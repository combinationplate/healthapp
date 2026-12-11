import type { Metadata } from "next";
import type { CSSProperties, ReactNode } from "react";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { TwoQuestionsForm } from "@/components/rep-ask/TwoQuestionsForm";
import { PREVIEW_ID, loadCourseOptions, verifyRepAskToken } from "@/lib/rep-ask/core";

/**
 * Two questions for a course (lib/rep-ask/core.ts).
 *
 * Opened from a personal link in an email or from the dashboard card. No
 * login: the link's token is the credential. Not linked from anywhere on the
 * site and marked noindex.
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Two questions, then your course | Pulse",
  robots: { index: false, follow: false },
};

const ink = "#0b1222";
const soft = "#3b4963";
const muted = "#7a8ba8";

const h1: CSSProperties = {
  fontFamily: "var(--font-display), Georgia, serif",
  fontSize: "26px",
  fontWeight: 500,
  lineHeight: 1.2,
  letterSpacing: "-0.01em",
  color: ink,
  margin: "0 0 10px",
};
const para: CSSProperties = { fontSize: "15px", lineHeight: 1.65, color: soft, margin: "0 0 12px" };

function Shell({ children }: { children: ReactNode }) {
  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#f6f5f0",
        fontFamily: "var(--font-body), system-ui, sans-serif",
        padding: "32px 16px 64px",
      }}
    >
      <div style={{ maxWidth: "560px", margin: "0 auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "20px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/favicon.svg" width={26} height={26} alt="" />
          <span style={{ fontFamily: "var(--font-display), Georgia, serif", fontSize: "20px", fontWeight: 600, color: ink }}>
            Pulse
          </span>
        </div>
        <div
          style={{
            background: "#ffffff",
            border: "1px solid rgba(11,18,34,0.08)",
            borderRadius: "16px",
            padding: "28px 24px",
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          {children}
        </div>
        <p style={{ fontSize: "12px", color: muted, textAlign: "center", marginTop: "18px", lineHeight: 1.6 }}>
          Pulse · Free continuing education, sponsored by the reps who visit you ·{" "}
          <a href="https://pulsereferrals.com" style={{ color: muted }}>
            pulsereferrals.com
          </a>
        </p>
      </div>
    </main>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Shell>
      <h1 style={h1}>{title}</h1>
      {children}
    </Shell>
  );
}

export default async function TwoQuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ u?: string; t?: string; s?: string }>;
}) {
  const { u = "", t = "", s = "" } = await searchParams;

  if (!verifyRepAskToken(u, t)) {
    return (
      <Notice title="That link did not work">
        <p style={para}>
          Open it again from the email we sent you. If it still does not work, reply to that email and we will sort it
          out.
        </p>
      </Notice>
    );
  }

  const admin = createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const source = s === "dashboard" ? "dashboard" : "email";

  // The admin's preview link: the real form with sample courses. Saves nothing.
  if (u === PREVIEW_ID) {
    const courses = await loadCourseOptions(admin, "Social Work", "Ethics");
    return (
      <Shell>
        <p
          style={{
            fontSize: "13px",
            background: "#FEF3C7",
            color: "#92400E",
            borderRadius: "8px",
            padding: "8px 12px",
            margin: "0 0 16px",
          }}
        >
          Preview. This is what a social worker sees. Nothing you enter is saved and no course is sent.
        </p>
        <TwoQuestionsForm
          u={u}
          t={t}
          firstName="Preview"
          source={source}
          courses={courses.map((c) => ({ id: c.id, name: c.label, hours: c.hours }))}
        />
      </Shell>
    );
  }

  const [{ data: profile }, { data: userRow }, { data: answered, error: answeredErr }] = await Promise.all([
    admin.from("profiles").select("role, full_name, discipline").eq("id", u).maybeSingle(),
    admin.from("users").select("name").eq("id", u).maybeSingle(),
    admin.from("rep_ask_answers").select("course_name, ce_send_id").eq("user_id", u).maybeSingle(),
  ]);

  if (answeredErr || !profile || profile.role !== "professional") {
    return (
      <Notice title="This offer is not open right now">
        <p style={para}>It is for healthcare professionals with a Pulse account. Reply to our email if you think this is a mistake.</p>
      </Notice>
    );
  }

  if (answered) {
    return (
      <Notice title="You have already answered. Thank you.">
        <p style={para}>
          {answered.ce_send_id
            ? `We sent your course${answered.course_name ? `, ${answered.course_name},` : ""} to the email on your Pulse account. It is also under My Courses when you log in.`
            : "Your course will be in your inbox within one business day."}
        </p>
        <p style={para}>
          <a href="/app" style={{ color: "#0d9488", fontWeight: 600 }}>
            Go to My Courses
          </a>
        </p>
      </Notice>
    );
  }

  const { data: openRequest } = await admin
    .from("ce_requests")
    .select("topic")
    .eq("professional_id", u)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const courses = await loadCourseOptions(admin, profile.discipline, openRequest?.topic ?? null);

  if (courses.length === 0) {
    return (
      <Notice title="We need to pick your course by hand">
        <p style={para}>
          We could not match a course to your license type automatically. Reply to our email with your license type and
          we will send you one.
        </p>
      </Notice>
    );
  }

  const firstName = String(profile.full_name || userRow?.name || "").trim().split(/\s+/)[0] || "";

  return (
    <Shell>
      <TwoQuestionsForm
        u={u}
        t={t}
        firstName={firstName}
        source={source}
        courses={courses.map((c) => ({ id: c.id, name: c.label, hours: c.hours }))}
      />
    </Shell>
  );
}
