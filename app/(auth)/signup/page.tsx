"use client";

import { createClient } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useEffect, useRef, useState, type FormEvent } from "react";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import { isJunkFacility, JUNK_FACILITY_MESSAGE, NO_FACILITY_VALUE } from "@/lib/validation/facility";
import { signupProblem } from "@/lib/validation/signup";
import { captureUtm, readUtm, utmLabel } from "@/lib/attribution";

const US_STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","DC"];

export default function SignupPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[var(--cream)]">
          <p className="text-sm text-[var(--ink-muted)]">Loading…</p>
        </div>
      }
    >
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const typeParam = searchParams.get("type") ?? "hcp";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<"manager" | "rep" | "professional">(
    typeParam === "sales" ? "rep" : typeParam === "manager" ? "manager" : "professional"
  );
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [discipline, setDiscipline] = useState("");
  const [facility, setFacility] = useState("");
  const [noFacility, setNoFacility] = useState(false);
  const [referralSource, setReferralSource] = useState("");
  const [referralOther, setReferralOther] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "error" | "success"; text: string } | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captchaRef = useRef<TurnstileInstance | undefined>(undefined);
  // Bot traps: a field humans never see, and the time the form was opened.
  const [website, setWebsite] = useState("");
  const openedAt = useRef(Date.now());

  // Campaign tags (utm_*) from the link that brought them here, saved by
  // components/analytics/UtmCapture.tsx on whichever page they landed on.
  // Someone who arrived from one of our emails gets that answer pre-filled.
  useEffect(() => {
    captureUtm(window.location.search);
    if (readUtm()?.medium === "email") {
      setReferralSource((prev) => prev || "Email from Pulse");
    }
  }, []);

  const isSales = role === "rep";
  const isManager = role === "manager";
  const isPro = role === "professional";

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setMessage(null);
    // Block placeholder facilities ("NA", "none", "various", …) BEFORE the
    // captcha token is consumed, so a failed attempt doesn't burn it.
    if (isPro && !noFacility && isJunkFacility(facility)) {
      setMessage({ type: "error", text: JUNK_FACILITY_MESSAGE });
      return;
    }
    // Bot traps — fail silently-ish so scripts learn nothing.
    if (website.trim() || Date.now() - openedAt.current < 3000) {
      setMessage({ type: "error", text: "Something went wrong — please try again." });
      return;
    }
    // Same rules as the Supabase signup hook, checked here so real users get a
    // clear message without burning the captcha token.
    const problem = signupProblem(fullName, email);
    if (problem) {
      setMessage({ type: "error", text: problem });
      return;
    }
    setLoading(true);
    const supabase = createClient();
    const accountType = role === "rep" ? "sales" : role === "manager" ? "manager" : "hcp";

    const metadata: Record<string, string> = {
      full_name: fullName,
      account_type: accountType,
      role,
    };
    if (isPro) {
      if (city.trim()) metadata.city = city.trim().replace(/\b\w/g, c => c.toUpperCase());
      if (state) metadata.state = state;
      if (discipline) metadata.discipline = discipline;
      const facilityValue = noFacility ? NO_FACILITY_VALUE : facility.trim();
      if (facilityValue) metadata.facility = facilityValue;
    }

    const referral =
      referralSource === "Other" ? "Other: " + referralOther.trim() : referralSource;
    if (referral) metadata.referral_source = referral;

    const utm = readUtm();
    if (utm?.source) metadata.utm_source = utm.source;
    if (utm?.medium) metadata.utm_medium = utm.medium;
    if (utm?.campaign) metadata.utm_campaign = utm.campaign;

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: metadata,
        emailRedirectTo: `${typeof window !== "undefined" ? window.location.origin : ""}/auth/callback?next=/app`,
        captchaToken: captchaToken ?? undefined,
      },
    });
    setLoading(false);
    if (error) {
      setMessage({ type: "error", text: error.message });
      // Turnstile tokens are single-use — a retry needs a fresh one.
      captchaRef.current?.reset();
      setCaptchaToken(null);
      return;
    }

    // Notify admin of the new signup immediately (non-blocking — a failure here
    // must never delay or break the user's signup).
    try {
      void fetch("/api/notify-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: data.user?.id,
          email,
          fullName,
          role,
          city: isPro ? city : undefined,
          state: isPro ? state : undefined,
          discipline: isPro ? discipline : undefined,
          facility: isPro ? (noFacility ? NO_FACILITY_VALUE : facility) : undefined,
          referralSource: referral,
          campaign: utmLabel(utm) || undefined,
        }),
      });
    } catch {
      // ignore
    }

    router.push("/app");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--cream)] px-7 py-12">
      <div className="w-full max-w-[400px] rounded-[var(--r-xl)] border border-[var(--border)] bg-white p-10 shadow-lg">
        <div className="mb-6 flex items-center gap-2 font-[family-name:var(--font-fraunces)] text-2xl font-extrabold text-[var(--ink)]">
          <svg width={32} height={22} viewBox="0 0 36 24"><path className="heartbeat-path" d="M0 12 L8 12 L11 4 L15 20 L19 8 L22 14 L25 12 L36 12" fill="none" stroke="#2455FF" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"/></svg>
          {isManager ? "Sales Manager Sign Up" : isSales ? "Create Your Rep Account" : "Create Free Account"}
        </div>
        <p className="mb-4 text-sm text-[var(--ink-muted)]">
          {isManager
            ? "Free to join, unlimited reps. $15 per opened CE — invoiced to your company or to each rep, your choice."
            : isSales
            ? "Free to join. $15 per CE, billed only when a professional opens it — your first one is on us."
            : "Get free CE courses, event invites, and local rep connections."}
        </p>
        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">I am a</label>
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as "manager" | "rep" | "professional")}
            className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
          >
            <option value="professional">Healthcare professional (nurse, social worker, case manager, therapist)</option>
            <option value="rep">Sales rep or liaison</option>
            <option value="manager">Sales team manager</option>
          </select>
          {isManager && (
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-muted)]">
              For people who manage a sales or business development team. Nurse managers and case managers: choose Healthcare professional to get free CE.
            </p>
          )}
        </div>
        <form onSubmit={handleSubmit} className="grid gap-4">
          <div>
            <label htmlFor="fullName" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">Full Name</label>
            <input
              id="fullName"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder={isManager ? "Sarah Martinez" : isSales ? "Alex Chen" : "Jennifer Lopez, RN"}
              className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">Email</label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder={isManager ? "sarah@company.com" : isSales ? "alex@hospice.com" : "jennifer@hospital.com"}
              className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              placeholder="••••••••"
              className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
            />
          </div>

          {isPro && (
            <>
              <div>
                <label htmlFor="discipline" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">Discipline</label>
                <select
                  id="discipline"
                  value={discipline}
                  onChange={(e) => setDiscipline(e.target.value)}
                  required
                  className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
                >
                  <option value="">Select…</option>
                  <option value="Nursing">Nursing</option>
                  <option value="Social Work">Social Work</option>
                  <option value="Case Mgmt">Case Management</option>
                  <option value="PT">Physical Therapy</option>
                  <option value="OT">Occupational Therapy</option>
                  <option value="SLP">Speech-Language Pathology</option>
                </select>
              </div>
              <div>
                <label htmlFor="facility" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">Facility</label>
                <input
                  id="facility"
                  type="text"
                  value={facility}
                  onChange={(e) => setFacility(e.target.value)}
                  required={!noFacility}
                  disabled={noFacility}
                  placeholder="St. Luke's Hospital"
                  className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none disabled:bg-[var(--cream)] disabled:text-[var(--ink-muted)]"
                />
                <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-[var(--ink-soft)]">
                  <input
                    type="checkbox"
                    checked={noFacility}
                    onChange={(e) => setNoFacility(e.target.checked)}
                  />
                  I&apos;m not based at a facility (independent, per diem, retired, …)
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="city" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">City</label>
                  <input
                    id="city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    required
                    placeholder="Houston"
                    className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="state" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">State</label>
                  <select
                    id="state"
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    required
                    className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
                  >
                    <option value="">Select…</option>
                    {US_STATES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label htmlFor="referral" className="mb-1.5 block text-xs font-semibold text-[var(--ink-soft)]">How did you hear about us?</label>
            <select
              id="referral"
              value={referralSource}
              onChange={(e) => setReferralSource(e.target.value)}
              required
              className="w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
            >
              <option value="">Select…</option>
              <option value="Google / search">Google or search engine</option>
              <option value="AI assistant">AI assistant (ChatGPT, Claude, etc.)</option>
              <option value="Facebook">Facebook</option>
              <option value="LinkedIn">LinkedIn</option>
              <option value="A colleague">A colleague</option>
              <option value="Email from H.I.S. Cornerstone">Email from H.I.S. Cornerstone</option>
              <option value="Email from Pulse">Email from Pulse</option>
              <option value="Event / QR code">An event or QR code</option>
              <option value="Other">Other</option>
            </select>
            {referralSource === "Other" && (
              <input
                type="text"
                value={referralOther}
                onChange={(e) => setReferralOther(e.target.value)}
                required
                placeholder="Please tell us"
                className="mt-2 w-full rounded-[var(--r)] border-[1.5px] border-[var(--border)] px-3.5 py-2.5 text-sm focus:border-[var(--blue)] focus:outline-none"
              />
            )}
          </div>

          {/* Honeypot: hidden from humans (and screen readers); bots fill it. */}
          <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="website">Website</label>
            <input
              id="website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
            />
          </div>

          <Turnstile
            ref={captchaRef}
            siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!}
            onSuccess={(token) => setCaptchaToken(token)}
            onExpire={() => setCaptchaToken(null)}
            options={{ size: "flexible", theme: "light" }}
          />
          {message && (
            <p className={`text-sm ${message.type === "error" ? "text-[var(--coral)]" : "text-[var(--teal)]"}`}>
              {message.text}
            </p>
          )}
          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-[var(--r)] py-3.5 text-[15px] font-bold text-white transition-colors disabled:opacity-60 ${
              isManager ? "bg-[var(--coral)] hover:opacity-90" : isSales ? "bg-[var(--blue)] hover:bg-[var(--blue-dark)]" : "bg-[var(--teal)] hover:bg-[var(--teal-dark)]"
            }`}
          >
            {loading ? "Creating account…" : isManager ? "Create Account" : isSales ? "Get Started" : "Create Free Account"}
          </button>
        </form>
        <p className="mt-6 text-center text-sm text-[var(--ink-soft)]">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-[var(--blue)] hover:underline">Sign in</Link>
        </p>
        <p className="mt-3 text-center">
          <Link href="/" className="text-sm text-[var(--ink-muted)] hover:underline">← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
