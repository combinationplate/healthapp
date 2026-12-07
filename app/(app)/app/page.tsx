import { createClient } from "@/lib/supabase/server";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { AppDashboard } from "@/components/app/AppDashboard";
import { PendingClaim } from "@/components/app/PendingClaim";
import { getProfile } from "@/lib/supabase/getProfile";
import type { ProfileRole } from "@/lib/supabase/getProfile";
import { sendWelcomeNow } from "@/lib/drip/welcome";

function roleFromMetadata(metadata: Record<string, unknown> | undefined): ProfileRole {
  const role = metadata?.role as string | undefined;
  if (role === "manager" || role === "rep" || role === "professional") return role;
  const accountType = (metadata?.account_type as string) ?? "";
  if (accountType.toLowerCase() === "sales") return "rep";
  if (accountType.toLowerCase() === "manager") return "manager";
  return "professional";
}

export default async function AppPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  let profile = await getProfile(user.id);

  if (!profile) {
    const role = roleFromMetadata(user.user_metadata);
    const fullName = (user.user_metadata?.full_name as string) ?? "";
    const meta = user.user_metadata ?? {};
    const admin = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
    await admin.from("profiles").upsert(
      {
        id: user.id,
        role,
        full_name: fullName,
        city: (meta.city as string) ?? null,
        state: (meta.state as string) ?? null,
        discipline: (meta.discipline as string) ?? null,
        facility: (meta.facility as string) ?? null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    // Store attribution. Kept out of the upsert so a missing referral_source
    // column (until the migration runs) can never block profile creation.
    if (meta.referral_source) {
      await admin
        .from("profiles")
        .update({ referral_source: meta.referral_source as string })
        .eq("id", user.id);
    }
    // Campaign tags from the signup link (utm_*). Separate update for the same
    // reason: until sql/2026-11-23-signup-utm.sql runs this does nothing.
    const tags: Record<string, string> = {};
    for (const key of ["utm_source", "utm_medium", "utm_campaign"] as const) {
      const value = meta[key];
      if (typeof value === "string" && value) tags[key] = value.slice(0, 64);
    }
    if (Object.keys(tags).length > 0) {
      await admin.from("profiles").update(tags).eq("id", user.id);
    }
    profile = { id: user.id, role, full_name: fullName };
  }

  // Enroll in drip + notify
  try {
    const admin = createServiceClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const dripSequence = profile.role === "rep" ? "rep_welcome"
      : profile.role === "manager" ? "manager_welcome"
      : "pro_welcome";

    const { data: existingDrip } = await admin
      .from("drip_enrollments")
      .select("id")
      .eq("user_id", user.id)
      .eq("sequence", dripSequence)
      .maybeSingle();

    if (!existingDrip) {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const roleLabel = profile.role === "rep" ? "Sales Rep"
        : profile.role === "manager" ? "Manager"
        : "Healthcare Professional";

      await resend.emails.send({
        from: "Pulse Alerts <hello@pulsereferrals.com>",
        to: "hello@pulsereferrals.com",
        subject: `New signup: ${profile.full_name || user.email} (${roleLabel})`,
        html: `
          <div style="font-family:'DM Sans',system-ui,sans-serif;max-width:480px;padding:24px;">
            <h2 style="margin:0 0 12px;font-size:18px;color:#0b1222;">New Pulse Signup</h2>
            <table style="font-size:14px;color:#3b4963;border-collapse:collapse;">
              <tr><td style="padding:4px 16px 4px 0;font-weight:600;color:#7a8ba8;">Name</td><td>${profile.full_name || "—"}</td></tr>
              <tr><td style="padding:4px 16px 4px 0;font-weight:600;color:#7a8ba8;">Email</td><td>${user.email}</td></tr>
              <tr><td style="padding:4px 16px 4px 0;font-weight:600;color:#7a8ba8;">Role</td><td>${roleLabel}</td></tr>
              <tr><td style="padding:4px 16px 4px 0;font-weight:600;color:#7a8ba8;">Time</td><td>${new Date().toLocaleString("en-US", { timeZone: "America/Chicago" })}</td></tr>
            </table>
          </div>
        `,
      });

      // Send the welcome email NOW (while they're in the dashboard) instead of
      // waiting for the daily cron; on failure the cron delivers it as fallback.
      const enrollmentStart = await sendWelcomeNow({
        email: user.email ?? "",
        name: profile.full_name,
        sequence: dripSequence,
      });

      await admin.from("drip_enrollments").insert({
        user_id: user.id,
        sequence: dripSequence,
        current_step: enrollmentStart.current_step,
        next_send_at: enrollmentStart.next_send_at,
        completed: false,
      });
    }
  } catch (e) {
    console.error("Drip enrollment error:", e);
  }

  const displayName = profile.full_name ?? (user.user_metadata?.full_name as string | undefined);
  const role = profile.role;
  const userTableRole = role === "manager" || role === "rep" || role === "professional" ? role : "manager";
  await supabase.from("users").upsert(
    { id: user.id, email: user.email ?? "", role: userTableRole, name: displayName ?? "" },
    { onConflict: "id" }
  );

  return (
    <>
      {/* Finishes a "Claim this intro" started on /demand before signup. */}
      <PendingClaim role={profile.role} />
      <AppDashboard
        userId={user.id}
        userEmail={user.email ?? ""}
        userDisplayName={displayName ?? null}
        initialRole={profile.role}
      />
    </>
  );
}