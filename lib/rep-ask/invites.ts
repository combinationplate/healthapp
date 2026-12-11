import type { SupabaseClient } from "@supabase/supabase-js";
import type { Resend } from "resend";
import { getEmailHtml } from "@/lib/drip/templates";
import { unsubscribeUrl } from "@/lib/pilot/invites";
import { ALERT_TO, APP_URL, PREVIEW_ID, REP_ASK_SEQUENCE, professionFor, repAskUrl } from "@/lib/rep-ask/core";

/**
 * The "two questions for a course" email (see lib/rep-ask/core.ts).
 *
 * Runs once a day from /api/drip/send. It does nothing unless this is set
 * in Vercel:
 *   REP_ASK_INVITES    "on"  = send;  "dry" = send nothing to professionals,
 *                      email a preview, a link to try the form, and the
 *                      numbers to the alert address
 * Optional:
 *   REP_ASK_DAILY_CAP  most emails in one day (default 40)
 *
 * Who gets it: professionals with a request no rep has picked up, not opted
 * out, who have not answered and have not had this email, and whose license
 * type we have courses for (so the form never dead-ends). Newest request
 * first. One email per person, ever: each is recorded as a completed
 * drip_enrollments row with sequence "rep_ask".
 */

export const REP_ASK_SUBJECT = "Two questions and we'll send you a course today";

export type RepAskInviteResult = {
  status: "off" | "nobody_left" | "dry_run" | "sent" | "error";
  detail?: string;
  sent?: number;
  failed?: number;
  would_send?: number;
  not_yet_emailed?: number;
};

type Row = Record<string, unknown>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Read a whole table past the 1,000-row page limit (ten pages at most). */
async function readAll(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>): Promise<Row[]> {
  const out: Row[] = [];
  for (let i = 0; i < 10; i++) {
    const { data, error } = await page(i * 1000, i * 1000 + 999);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return out;
}

export async function runRepAskInvites(
  admin: SupabaseClient,
  resend: Resend,
  /** Stop starting new emails after this time (ms since epoch) so the cron run never times out. */
  deadline: number = Date.now() + 40000
): Promise<RepAskInviteResult> {
  const mode = (process.env.REP_ASK_INVITES || "off").trim().toLowerCase();
  if (mode !== "on" && mode !== "dry") return { status: "off" };

  try {
    const dailyCap = Math.max(1, Number(process.env.REP_ASK_DAILY_CAP) || 40);

    // 1. Who has an open request? Newest request first.
    const requests = await readAll((from, to) =>
      admin
        .from("ce_requests")
        .select("professional_id, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .range(from, to)
    );
    const waiting: string[] = [];
    const seen = new Set<string>();
    for (const r of requests) {
      const id = r.professional_id as string;
      if (id && !seen.has(id)) {
        seen.add(id);
        waiting.push(id);
      }
    }

    // 2. Leave out anyone who is not a professional, opted out, already
    //    emailed, or already answered (from the dashboard card, say).
    const [profiles, emailed, answered] = await Promise.all([
      readAll((from, to) =>
        admin
          .from("profiles")
          .select("id, full_name, email, discipline")
          .eq("role", "professional")
          .is("marketing_opt_out_at", null)
          .order("id")
          .range(from, to)
      ),
      readAll((from, to) =>
        admin.from("drip_enrollments").select("user_id").eq("sequence", REP_ASK_SEQUENCE).order("user_id").range(from, to)
      ),
      readAll((from, to) => admin.from("rep_ask_answers").select("user_id").order("user_id").range(from, to)),
    ]);
    const profileById = new Map(
      profiles.filter((p) => professionFor(p.discipline as string | null)).map((p) => [p.id as string, p])
    );
    const done = new Set<string>([...emailed, ...answered].map((r) => r.user_id as string));
    const pool = waiting.filter((id) => profileById.has(id) && !done.has(id));
    if (pool.length === 0) return { status: "nobody_left", not_yet_emailed: 0 };

    // Most professional emails live in the users table, not on the profile.
    // Look a little past today's number so a person with no address on file
    // is passed over instead of using up a place in the batch every day.
    const shortlist = pool.slice(0, dailyCap + 25);
    const { data: userRows } = await admin.from("users").select("id, email, name").in("id", shortlist);
    const users = new Map((userRows ?? []).map((u) => [u.id as string, u]));
    const emailOf = (id: string) =>
      ((profileById.get(id)?.email as string | null) || (users.get(id)?.email as string | undefined) || "").trim();
    const nameOf = (id: string) =>
      (profileById.get(id)?.full_name as string | null) ?? (users.get(id)?.name as string | undefined) ?? undefined;
    const batch = shortlist.filter((id) => emailOf(id)).slice(0, dailyCap);
    if (batch.length === 0) return { status: "nobody_left", not_yet_emailed: 0 };

    const replyTo = process.env.REPLY_TO_EMAIL ?? "hello@hiscornerstone.com";

    // 3a. Dry run: nobody is emailed; the alert address gets the email as
    //     written, a link to try the form (it saves nothing), and the numbers.
    if (mode === "dry") {
      const previewLink = repAskUrl(PREVIEW_ID);
      const preview = getEmailHtml("rep-ask", {
        name: "Preview",
        repAsk: { formUrl: previewLink, unsubscribeUrl: `${APP_URL}/api/email/unsubscribe` },
      });
      await resend.emails.send({
        from: "Pulse Alerts <hello@pulsereferrals.com>",
        to: ALERT_TO,
        subject: `DRY RUN - two questions: would email ${batch.length} today`,
        html:
          `<div style="font-family:system-ui,sans-serif;font-size:14px;color:#3b4963;padding:16px;">` +
          `<p><strong>Nothing was sent to professionals.</strong> Set REP_ASK_INVITES=on in Vercel to start.</p>` +
          `<p>Would email today: ${batch.length} (daily cap ${dailyCap}) · Professionals with an open request not yet emailed: ${pool.length}</p>` +
          `<p>Try the form the way they will see it. This link saves nothing and sends no course: ` +
          `<a href="${previewLink}">${previewLink}</a></p>` +
          `<hr/><p>Subject: ${REP_ASK_SUBJECT}</p><p>The email they would get:</p></div>` +
          preview,
      });
      return { status: "dry_run", would_send: batch.length, not_yet_emailed: pool.length };
    }

    // 3b. Send. Record first, so a crash can never email someone twice.
    let sent = 0;
    let failed = 0;
    for (const id of batch) {
      if (Date.now() > deadline) break; // the rest go tomorrow
      const email = emailOf(id);
      const { data: row, error: insErr } = await admin
        .from("drip_enrollments")
        .insert({
          user_id: id,
          sequence: REP_ASK_SEQUENCE,
          current_step: 1,
          next_send_at: new Date().toISOString(),
          completed: true,
        })
        .select("id")
        .single();
      if (insErr || !row) {
        failed++;
        continue;
      }
      try {
        const unsub = unsubscribeUrl(id);
        const { error: sendErr } = await resend.emails.send({
          from: "Pulse <hello@pulsereferrals.com>",
          to: email,
          replyTo,
          subject: REP_ASK_SUBJECT,
          html: getEmailHtml("rep-ask", {
            name: nameOf(id),
            email,
            repAsk: { formUrl: repAskUrl(id), unsubscribeUrl: unsub },
          }),
          headers: {
            "List-Unsubscribe": `<${unsub}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });
        if (sendErr) throw new Error(sendErr.message);
        sent++;
      } catch (e) {
        console.error("Two-questions email failed to send:", e);
        await admin.from("drip_enrollments").delete().eq("id", row.id); // not emailed after all
        failed++;
      }
      await sleep(600); // stay under Resend's rate limit
    }

    if (sent > 0) {
      try {
        await resend.emails.send({
          from: "Pulse Alerts <hello@pulsereferrals.com>",
          to: ALERT_TO,
          subject: `Two questions: ${sent} emailed today`,
          html:
            `<div style="font-family:system-ui,sans-serif;font-size:14px;color:#3b4963;padding:16px;">` +
            `<p>${sent} professionals with an open request got the two-question email today${failed ? ` (${failed} failed)` : ""}.</p>` +
            `<p>Not yet emailed: ${pool.length - sent}. Answers arrive as their own alert and are listed on the admin page. ` +
            `To pause, set REP_ASK_INVITES=off in Vercel.</p></div>`,
        });
      } catch (e) {
        console.error("Two-questions summary failed:", e);
      }
    }

    return { status: "sent", sent, failed, not_yet_emailed: pool.length - sent };
  } catch (e) {
    console.error("Two-questions emails crashed:", e);
    return { status: "error", detail: e instanceof Error ? e.message : String(e) };
  }
}
