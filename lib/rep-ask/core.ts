import { createHmac, timingSafeEqual } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Resend } from "resend";
import { createWooCoupon } from "@/lib/woocommerce/createCoupon";
import { buildCeEmailHtml, buildCeEmailText } from "@/lib/email/ce-email";

/**
 * Two questions for a course.
 *
 * A professional answers two questions on /two-questions:
 *   1. which companies' reps visit their facility
 *   2. would their department take a continuing education lunch
 * and gets one course from the house account (Pulse Team) for it.
 *
 * The answers are leads for rep outreach. Rules that go with them:
 *   - a professional's name and facility are never given to a company;
 *   - a department is named to a rep only after the rep commits to hosting
 *     and the professional has said yes by email.
 *
 * One course per person, ever: rep_ask_answers.user_id is unique.
 * The link is personal and needs no login (an HMAC of the user id, the same
 * approach as the unsubscribe link in lib/pilot/invites.ts).
 */

export const REP_ASK_SEQUENCE = "rep_ask";
export const REP_ASK_PATH = "/two-questions";
/** Stand-in id for the admin's preview link. Stores nothing, sends nothing. */
export const PREVIEW_ID = "preview";

export const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "https://pulsereferrals.com").replace(/\/$/, "");
export const HOUSE_EMAIL = (process.env.HOUSE_ACCOUNT_EMAIL || "hello@pulsereferrals.com")
  .split(",")[0]
  .trim()
  .toLowerCase();
export const ALERT_TO = (process.env.SIGNUP_ALERT_EMAIL || "hello@pulsereferrals.com")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const MAX_COMPANIES = 6;
export const LUNCH_ANSWERS = ["yes", "maybe", "no"] as const;
export type LunchAnswer = (typeof LUNCH_ANSWERS)[number];

/* ── Personal links ────────────────────────────────────────────────── */

function secret(): string {
  return process.env.CRON_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "";
}

export function repAskToken(userId: string): string {
  return createHmac("sha256", secret()).update(`rep-ask:${userId}`).digest("hex").slice(0, 32);
}

export function verifyRepAskToken(userId: string, token: string): boolean {
  if (!userId || !token || !secret()) return false;
  const expected = Buffer.from(repAskToken(userId));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export function repAskUrl(userId: string, source: "email" | "dashboard" = "email"): string {
  const base = `${APP_URL}${REP_ASK_PATH}?u=${encodeURIComponent(userId)}&t=${repAskToken(userId)}`;
  return source === "dashboard" ? `${base}&s=dashboard` : base;
}

/* ── Cleaning what people type ─────────────────────────────────────── */

/** Company names only: trimmed, de-duplicated, at most MAX_COMPANIES. */
export function cleanCompanies(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const name = String(item ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/[\u0000-\u001f<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
    if (name.length < 2 || !/[a-z0-9]/i.test(name)) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(name);
    if (out.length >= MAX_COMPANIES) break;
  }
  return out;
}

/** Whole number of people from 1 to 500, or null. */
export function cleanHeadcount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const n = Math.round(Number(raw));
  return Number.isFinite(n) && n >= 1 && n <= 500 ? n : null;
}

/* ── Courses a person can pick ─────────────────────────────────────── */

/** profiles.discipline → course_professions.profession */
const PROFESSION: Record<string, string> = {
  nursing: "Nursing",
  "registered nurse (rn)": "Nursing",
  "social work": "Social Work",
  "social worker": "Social Work",
  "case mgmt": "Case Management",
  "case management": "Case Management",
  pt: "PT",
  ot: "OT",
  "occupational therapist": "OT",
  slp: "ST",
  st: "ST",
  "speech-language pathologist": "ST",
};

export function professionFor(discipline: string | null | undefined): string | null {
  return PROFESSION[(discipline ?? "").trim().toLowerCase()] ?? null;
}

export type CourseOption = {
  id: string;
  /** The name exactly as stored. ce_sends.course_name must keep it: the completion webhook matches on it. */
  name: string;
  /** The name for people to read, without internal prefixes like "*NEW*". */
  label: string;
  hours: number;
  topic: string | null;
  product_id: number;
};

/**
 * Courses approved for this person's profession, with the ones on their
 * requested topic first. A person whose profession we cannot place gets no
 * list (the page then says so) instead of a course that may not count for
 * their license. Whole-hour courses only: ce_sends.course_hours is an integer.
 */
export async function loadCourseOptions(
  admin: SupabaseClient,
  discipline: string | null | undefined,
  requestTopic?: string | null
): Promise<CourseOption[]> {
  const profession = professionFor(discipline);
  if (!profession) return [];
  const { data, error } = await admin
    .from("course_professions")
    .select("profession, courses(id, name, hours, topic, product_id, active)")
    .eq("profession", profession)
    .limit(500);
  if (error) return [];

  const byId = new Map<string, CourseOption>();
  for (const row of (data ?? []) as unknown as { courses: unknown }[]) {
    const c = (Array.isArray(row.courses) ? row.courses[0] : row.courses) as
      | { id?: string; name?: string; hours?: number | string; topic?: string | null; product_id?: number | null; active?: boolean | null }
      | null;
    if (!c?.id || !c.name || !c.product_id || c.active === false) continue;
    const hours = Number(c.hours);
    if (!Number.isInteger(hours) || hours < 1) continue;
    byId.set(c.id, { id: c.id, name: c.name, label: c.name.replace(/^\*[^*]+\*\s*/, "").replace(/\s+/g, " ").trim(), hours, topic: c.topic ?? null, product_id: c.product_id });
  }

  const wanted = (requestTopic ?? "").trim().toLowerCase();
  const onTopic = (c: CourseOption) => {
    const t = (c.topic ?? "").trim().toLowerCase();
    return t.length > 0 && t !== "general" && wanted.length > 0 && (wanted.startsWith(t) || t.startsWith(wanted)) ? 0 : 1;
  };
  return [...byId.values()].sort((a, b) => onTopic(a) - onTopic(b) || a.hours - b.hours || a.label.localeCompare(b.label));
}

/* ── Sending the course from the house account ─────────────────────── */

export type HouseSendResult = { ok: true; ceSendId: string } | { ok: false; error: string; ceSendId?: string };

export const THANKS_NOTE =
  "Thanks for answering our two questions. This course is on us. Your request for a sponsored course stays open.";

function couponCode(): string {
  const now = new Date();
  const mon = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"][now.getUTCMonth()];
  const year = String(now.getUTCFullYear()).slice(-2);
  const suffix = Math.random().toString(36).substring(2, 8).toUpperCase().padEnd(6, "X");
  return `PULSETEAM-TQ-${mon}${year}-${suffix}`;
}

/**
 * One free course from the house account. It is recorded like any other
 * house send (never billable: billing skips the house account by email) and
 * shows up in the person's My Courses. Their open request is left alone.
 */
export async function sendHouseCourse(
  admin: SupabaseClient,
  resend: Resend,
  person: {
    name: string;
    email: string;
    discipline?: string | null;
    city?: string | null;
    state?: string | null;
    facility?: string | null;
  },
  course: CourseOption
): Promise<HouseSendResult> {
  const email = person.email.trim().toLowerCase();

  const { data: house } = await admin.from("users").select("id").ilike("email", HOUSE_EMAIL).limit(1).maybeSingle();
  if (!house?.id) return { ok: false, error: `House account ${HOUSE_EMAIL} not found` };

  const { data: contact, error: contactErr } = await admin
    .from("professionals")
    .upsert(
      {
        rep_id: house.id,
        name: person.name,
        email,
        discipline: person.discipline ?? null,
        city: person.city ?? null,
        state: person.state ?? null,
        facility: person.facility ?? null,
      },
      { onConflict: "rep_id,email" }
    )
    .select("id")
    .single();
  if (contactErr || !contact) return { ok: false, error: `Could not save the contact: ${contactErr?.message ?? "no row"}` };

  const code = couponCode();
  const expires = new Date();
  expires.setDate(expires.getDate() + 90);
  const woo = await createWooCoupon({
    code,
    amount: "100",
    discountType: "percent",
    productIds: [course.product_id],
    dateExpires: expires.toISOString().split("T")[0],
    usageLimit: 1,
    description: `Pulse two questions: ${course.label} (100% Free)`,
  });
  if (woo.error) return { ok: false, error: `Could not create the coupon: ${woo.error}` };

  const { data: send, error: sendErr } = await admin
    .from("ce_sends")
    .insert({
      rep_id: house.id,
      professional_id: contact.id,
      course_id: course.id,
      course_name: course.name,
      course_hours: course.hours,
      discount: "100% Free",
      coupon_code: code,
      personal_message: THANKS_NOTE,
      product_id: course.product_id,
      recipient_email: email,
      source: "manual",
    })
    .select("id")
    .single();
  if (sendErr || !send) return { ok: false, error: `Coupon ${code} was created but the send was not saved: ${sendErr?.message ?? "no row"}` };

  const params = {
    recipientName: person.name,
    courseName: course.label,
    courseHours: course.hours,
    couponCode: code,
    accessUrl: `${APP_URL}/r/${code}`,
    discount: "100% Free",
    repName: "Pulse Team",
    repEmail: HOUSE_EMAIL,
    repOrgName: "",
    personalMessage: THANKS_NOTE,
  };
  let emailError: string | null = null;
  let resendId: string | null = null;
  try {
    const { data, error } = await resend.emails.send({
      from: "Pulse <hello@pulsereferrals.com>",
      to: email,
      replyTo: process.env.REPLY_TO_EMAIL ?? "hello@hiscornerstone.com",
      subject: `Your course from Pulse: ${course.label}`,
      html: buildCeEmailHtml(params),
      text: buildCeEmailText(params),
    });
    if (error) emailError = error.message ?? "Email send failed";
    else resendId = data?.id ?? null;
  } catch (e) {
    emailError = e instanceof Error ? e.message : String(e);
  }

  await admin
    .from("ce_sends")
    .update(
      emailError
        ? { email_error: emailError }
        : { email_sent_at: new Date().toISOString(), ...(resendId ? { resend_email_id: resendId } : {}) }
    )
    .eq("id", send.id);

  if (emailError) return { ok: false, ceSendId: send.id, error: `Course ${code} is in My Courses but the email failed: ${emailError}` };
  return { ok: true, ceSendId: send.id };
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
