import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import {
  ALERT_TO,
  LUNCH_ANSWERS,
  PREVIEW_ID,
  cleanCompanies,
  cleanHeadcount,
  escapeHtml,
  loadCourseOptions,
  repAskUrl,
  sendHouseCourse,
  verifyRepAskToken,
  type LunchAnswer,
} from "@/lib/rep-ask/core";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Two questions for a course (lib/rep-ask/core.ts).
 *
 * GET   signed-in professional: should the dashboard show the card, and
 *       what is their personal link?
 * POST  the form on /two-questions. The personal link's token is the only
 *       credential, so it works from an email without logging in.
 *
 * Optional env:
 *   REP_ASK_DASHBOARD         "off" hides the dashboard card
 *   REP_ASK_DAILY_COURSE_CAP  most thank-you courses sent in one day
 *                             (default 60). Past it, answers are still saved
 *                             and the alert says to send the course by hand.
 */

function service(): SupabaseClient {
  return createServiceClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
}

export async function GET() {
  const hidden = NextResponse.json({ show: false });
  try {
    if ((process.env.REP_ASK_DASHBOARD || "").trim().toLowerCase() === "off") return hidden;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return hidden;

    const admin = service();
    const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).maybeSingle();
    if (profile?.role !== "professional") return hidden;

    // If the table is not there yet (migration not run), show nothing.
    const { data: answered, error } = await admin
      .from("rep_ask_answers")
      .select("id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error || answered) return hidden;

    return NextResponse.json({ show: true, url: repAskUrl(user.id, "dashboard") });
  } catch {
    return hidden;
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as {
      u?: string;
      t?: string;
      companies?: unknown;
      noReps?: unknown;
      lunch?: unknown;
      headcount?: unknown;
      courseId?: unknown;
      source?: unknown;
    };
    const userId = String(body.u ?? "");
    if (!verifyRepAskToken(userId, String(body.t ?? ""))) {
      return NextResponse.json({ error: "bad_link", message: "That link did not work. Open it again from your email." }, { status: 401 });
    }

    const noReps = body.noReps === true;
    const companies = noReps ? [] : cleanCompanies(body.companies);
    const lunch = String(body.lunch ?? "") as LunchAnswer;
    const courseId = String(body.courseId ?? "");
    if (companies.length === 0 && !noReps) {
      return NextResponse.json(
        { error: "companies", message: "Name at least one company, or tick the box if no reps visit." },
        { status: 400 }
      );
    }
    if (!LUNCH_ANSWERS.includes(lunch)) {
      return NextResponse.json({ error: "lunch", message: "Pick yes, maybe or no for the lunch question." }, { status: 400 });
    }
    if (!courseId) {
      return NextResponse.json({ error: "course", message: "Pick the course you want." }, { status: 400 });
    }
    const headcount = lunch === "no" ? null : cleanHeadcount(body.headcount);

    // The admin's preview link: check the answers like a real one, save nothing.
    if (userId === PREVIEW_ID) {
      return NextResponse.json({ success: true, preview: true, courseSent: true, courseName: "(preview, no course sent)" });
    }

    const admin = service();
    const [{ data: profile }, { data: userRow }] = await Promise.all([
      admin.from("profiles").select("id, role, full_name, email, discipline, city, state, facility").eq("id", userId).maybeSingle(),
      admin.from("users").select("email, name").eq("id", userId).maybeSingle(),
    ]);
    if (!profile || profile.role !== "professional") {
      return NextResponse.json({ error: "not_eligible", message: "This offer is for healthcare professionals with a Pulse account." }, { status: 403 });
    }
    const email = String(profile.email || userRow?.email || "").trim().toLowerCase();
    const name = String(profile.full_name || userRow?.name || "").trim() || "there";
    if (!email) {
      return NextResponse.json({ error: "no_email", message: "We have no email address on your account. Reply to our email and we will sort it out." }, { status: 400 });
    }

    const { data: existing } = await admin.from("rep_ask_answers").select("id").eq("user_id", userId).maybeSingle();
    if (existing) {
      return NextResponse.json({ error: "already", message: "You have already answered. One course per person." }, { status: 409 });
    }

    const { data: openRequest } = await admin
      .from("ce_requests")
      .select("topic")
      .eq("professional_id", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const options = await loadCourseOptions(admin, profile.discipline, openRequest?.topic ?? null);
    const course = options.find((c) => c.id === courseId);
    if (!course) {
      return NextResponse.json({ error: "course", message: "That course is not available. Pick another one." }, { status: 400 });
    }

    // Save the answers first. user_id is unique, so two fast clicks (or two
    // open tabs) can only ever produce one row and one course.
    const { data: saved, error: saveErr } = await admin
      .from("rep_ask_answers")
      .insert({
        user_id: userId,
        companies,
        no_reps_visit: noReps,
        lunch,
        headcount,
        course_id: course.id,
        course_name: course.label,
        source: body.source === "dashboard" ? "dashboard" : "email",
      })
      .select("id")
      .single();
    if (saveErr || !saved) {
      if (saveErr?.code === "23505") {
        return NextResponse.json({ error: "already", message: "You have already answered. One course per person." }, { status: 409 });
      }
      console.error("rep_ask_answers insert failed:", saveErr?.message);
      return NextResponse.json({ error: "server", message: "Something went wrong saving your answers. Please try again." }, { status: 500 });
    }

    // Send the course, unless today's allowance is used up.
    const resend = new Resend(process.env.RESEND_API_KEY);
    const cap = Math.max(1, Number(process.env.REP_ASK_DAILY_COURSE_CAP) || 60);
    const dayStart = new Date();
    dayStart.setUTCHours(0, 0, 0, 0);
    const { count: sentToday } = await admin
      .from("rep_ask_answers")
      .select("id", { count: "exact", head: true })
      .not("ce_send_id", "is", null)
      .gte("created_at", dayStart.toISOString());

    let sendError: string | null = null;
    let ceSendId: string | null = null;
    if ((sentToday ?? 0) >= cap) {
      sendError = `Daily limit of ${cap} thank-you courses reached. Send this one by hand from the house account.`;
    } else {
      const result = await sendHouseCourse(
        admin,
        resend,
        { name, email, discipline: profile.discipline, city: profile.city, state: profile.state, facility: profile.facility },
        course
      );
      ceSendId = result.ceSendId ?? null;
      if ("error" in result) sendError = result.error;
    }
    await admin.from("rep_ask_answers").update({ ce_send_id: ceSendId, send_error: sendError }).eq("id", saved.id);

    // Tell the admin. This is the lead.
    try {
      const where = [profile.city, profile.state].filter(Boolean).join(", ") || "location not given";
      const lunchLine =
        lunch === "no" ? "No" : `${lunch === "yes" ? "Yes" : "Maybe"}${headcount ? `, about ${headcount} people` : ""}`;
      await resend.emails.send({
        from: "Pulse Alerts <hello@pulsereferrals.com>",
        to: ALERT_TO,
        subject: `${sendError ? "ACTION NEEDED - " : ""}Two questions answered: ${companies.length ? companies.join(", ").slice(0, 80) : "no reps visit"} (${where})`,
        html:
          `<div style="font-family:system-ui,sans-serif;font-size:14px;color:#3b4963;padding:16px;line-height:1.6;">` +
          (sendError
            ? `<p style="color:#b42318;"><strong>The course did not go out:</strong> ${escapeHtml(sendError)}<br/>They were told it will arrive within one business day.</p>`
            : "") +
          `<p><strong>${escapeHtml(name)}</strong> (${escapeHtml(email)})<br/>` +
          `${escapeHtml(String(profile.discipline ?? "discipline not given"))} · ${escapeHtml(String(profile.facility ?? "facility not given"))} · ${escapeHtml(where)}</p>` +
          `<p><strong>Companies whose reps visit:</strong> ${companies.length ? companies.map(escapeHtml).join("; ") : "none visit"}</p>` +
          `<p><strong>Continuing education lunch:</strong> ${lunchLine}</p>` +
          `<p><strong>Course picked:</strong> ${escapeHtml(course.label)}</p>` +
          `<p style="color:#7a8ba8;">Reminder: their name and facility never go to a company. A department is named to a rep only after the rep commits to hosting and this person says yes by email.</p></div>`,
      });
    } catch (e) {
      console.error("Two-questions alert failed:", e);
    }

    return NextResponse.json({ success: true, courseSent: !sendError, courseName: course.label });
  } catch (e) {
    console.error("rep-ask POST crashed:", e);
    return NextResponse.json({ error: "server", message: "Something went wrong. Please try again." }, { status: 500 });
  }
}
