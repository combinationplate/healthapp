import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { SEQUENCES } from "@/lib/drip/sequences";
import { getEmailHtml } from "@/lib/drip/templates";
import { runPilotInvites } from "@/lib/pilot/invites";
import { runRepAskInvites } from "@/lib/rep-ask/invites";

export const dynamic = "force-dynamic";
// Up to 100 drip emails plus the day's pilot invitations, sent one at a time.
export const maxDuration = 60;

export async function GET(request: Request) {
  const startedAt = Date.now();
  // Vercel Cron sends "Authorization: Bearer $CRON_SECRET" automatically when
  // the CRON_SECRET env var is set. Until it's set, we refuse — this endpoint
  // must never be publicly triggerable.
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const now = new Date().toISOString();

  const { data: pending, error } = await admin
    .from("drip_enrollments")
    .select("*")
    .eq("completed", false)
    .lte("next_send_at", now)
    .limit(100);

  if (error) {
    console.error("Failed to fetch pending drips:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let sent = 0;
  let skipped = 0;
  let completed = 0;

  for (const enrollment of pending ?? []) {
    const sequence = SEQUENCES[enrollment.sequence];
    if (!sequence) {
      await admin.from("drip_enrollments").update({ completed: true }).eq("id", enrollment.id);
      skipped++;
      continue;
    }

    const step = sequence.steps[enrollment.current_step];
    if (!step) {
      await admin.from("drip_enrollments").update({ completed: true }).eq("id", enrollment.id);
      completed++;
      continue;
    }

    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, email, marketing_opt_out_at")
      .eq("id", enrollment.user_id)
      .single();

    // Unsubscribed (see /api/email/unsubscribe): end the sequence, send nothing.
    if (profile?.marketing_opt_out_at) {
      await admin.from("drip_enrollments").update({ completed: true }).eq("id", enrollment.id);
      skipped++;
      continue;
    }

    const { data: authUser } = await admin.auth.admin.getUserById(enrollment.user_id);
    const userEmail = profile?.email || authUser?.user?.email;
    const userName = profile?.full_name || (authUser?.user?.user_metadata?.full_name as string | undefined);

    if (!userEmail) {
      skipped++;
      continue;
    }

    // Conditional steps (e.g. only nudge reps who haven't sent a CE yet)
    let conditionMet = true;
    if (step.condition === "no_ce_sent") {
      const { count } = await admin
        .from("ce_sends")
        .select("id", { count: "exact", head: true })
        .eq("rep_id", enrollment.user_id)
        .eq("is_test", false);
      conditionMet = (count ?? 0) === 0;
    } else if (step.condition === "no_rep_joined") {
      // Manager sequences: skip once at least one rep has joined their org.
      const { data: mgrProfile } = await admin
        .from("profiles")
        .select("org_id")
        .eq("id", enrollment.user_id)
        .single();
      if (mgrProfile?.org_id) {
        const { count } = await admin
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("org_id", mgrProfile.org_id)
          .eq("role", "rep");
        conditionMet = (count ?? 0) === 0;
      }
    }

    // Condition no longer holds → skip this step and advance to the next one
    if (step.condition && !conditionMet) {
      const nextStep = enrollment.current_step + 1;
      if (nextStep >= sequence.steps.length) {
        await admin.from("drip_enrollments").update({ completed: true }).eq("id", enrollment.id);
        completed++;
      } else {
        const nextDelay = sequence.steps[nextStep].delaySeconds;
        const nextSendAt = new Date(Date.now() + nextDelay * 1000).toISOString();
        await admin
          .from("drip_enrollments")
          .update({ current_step: nextStep, next_send_at: nextSendAt })
          .eq("id", enrollment.id);
      }
      skipped++;
      continue;
    }

    try {
      const html = getEmailHtml(step.template, { name: userName ?? undefined, email: userEmail });
      await resend.emails.send({
        from: "Pulse <hello@pulsereferrals.com>",
        to: userEmail,
        replyTo: process.env.REPLY_TO_EMAIL ?? "hello@hiscornerstone.com",
        subject: step.subject,
        html,
      });
      sent++;

      const nextStep = enrollment.current_step + 1;
      if (nextStep >= sequence.steps.length) {
        await admin
          .from("drip_enrollments")
          .update({ completed: true, current_step: nextStep })
          .eq("id", enrollment.id);
        completed++;
      } else {
        const nextDelay = sequence.steps[nextStep].delaySeconds;
        const nextSendAt = new Date(Date.now() + nextDelay * 1000).toISOString();
        await admin
          .from("drip_enrollments")
          .update({ current_step: nextStep, next_send_at: nextSendAt })
          .eq("id", enrollment.id);
      }
    } catch (e) {
      console.error(`Failed to send drip to ${userEmail}:`, e);
      skipped++;
    }
  }

  // Pilot-test invitations for new H.I.S. Cornerstone courses. Does nothing
  // unless PILOT_INVITES and HISC_PILOT_FEED_KEY are set (lib/pilot/invites.ts).
  const pilot = await runPilotInvites(admin, resend);

  // The "two questions for a course" email to professionals whose request
  // no rep has picked up. Does nothing unless REP_ASK_INVITES is set
  // (lib/rep-ask/invites.ts). It stops starting new emails 45 seconds into
  // this run and picks up the rest tomorrow.
  const repAsk = await runRepAskInvites(admin, resend, startedAt + 45000);

  return NextResponse.json({ processed: (pending ?? []).length, sent, skipped, completed, pilot, repAsk });
}
