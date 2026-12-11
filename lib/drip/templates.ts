const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "https://pulsereferrals.com";

function wrap(body: string, footerExtra: string = ""): string {
  return `
<div style="font-family:'DM Sans',system-ui,sans-serif;max-width:560px;margin:0 auto;color:#0b1222;">
  <div style="padding:32px;">
    <div style="margin-bottom:24px;">
      <img src="${APP_URL}/logo-email.png" width="32" height="32" alt="Pulse" style="display:block;border:0;outline:none;" />
    </div>
    ${body}
    <div style="margin-top:32px;padding-top:20px;border-top:1px solid rgba(11,18,34,0.08);font-size:12px;color:#7a8ba8;">
      Pulse · Free CE distribution for healthcare teams · <a href="${APP_URL}" style="color:#2455ff;text-decoration:none;">pulsereferrals.com</a>${footerExtra}
    </div>
  </div>
</div>`;
}

function btn(text: string, href: string, color: string = "#2455ff"): string {
  return `<a href="${href}" style="display:inline-block;background:${color};color:#fff;font-weight:700;padding:14px 32px;border-radius:10px;font-size:15px;text-decoration:none;margin:8px 0;">${text}</a>`;
}

function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export type PilotInviteData = {
  /** Titles of the courses open for pilot testing, from the hiscornerstone.com feed. */
  courses: string[];
  signupUrl: string;
  /** Days a tester has to finish. */
  days: number;
  unsubscribeUrl: string;
};

export type RepAskData = {
  /** The person's own link to the two-question form (lib/rep-ask/core.ts). */
  formUrl: string;
  unsubscribeUrl: string;
};

export function getEmailHtml(
  template: string,
  data: { name?: string; email?: string; pilot?: PilotInviteData; repAsk?: RepAskData }
): string {
  const firstName = data.name?.split(/\s+/)[0] || "there";

  switch (template) {
    case "rep-welcome-0":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Welcome to Pulse, ${firstName}!</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          You're set up and ready to start building referral relationships with free CE courses.
          Here's how to send your first CE in 60 seconds:
        </p>
        <ol style="font-size:14px;color:#3b4963;line-height:2;padding-left:20px;">
          <li><strong>Add a professional</strong>: a nurse, social worker, or case manager you work with</li>
          <li><strong>Pick a course</strong>: ethics, palliative care, mental health, and more</li>
          <li><strong>Hit send</strong>: they get a free CE course by email instantly</li>
        </ol>
        <p style="font-size:14px;color:#0d9488;font-weight:700;margin:0 0 4px;">
          Your first CE is on us — you're only ever billed when a professional actually starts a course, and the first one is free.
        </p>
        ${btn("Open Your Dashboard →", `${APP_URL}/app`)}
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          You can also generate a QR code and branded flyer to leave at facilities.
        </p>
      `);

    case "rep-welcome-1":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Your QR Code Is Ready</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, heading to a facility soon? Generate a QR code flyer from your dashboard.
          When a nurse scans it, they enter their email and get a free CE course instantly.
          No app needed, takes 10 seconds.
        </p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Print it, or just show the QR code on your phone. Either way, it's the easiest
          way to distribute CEs at a facility visit.
        </p>
        ${btn("Generate Your QR Flyer →", `${APP_URL}/app`)}
      `);

    case "rep-welcome-2":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">3 Ways to Use Pulse at Your Next Visit</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, here are the ways reps are using Pulse in the field:
        </p>
        <div style="background:#f6f5f0;border-radius:12px;padding:20px;margin:16px 0;">
          <p style="font-size:14px;color:#0b1222;margin:0 0 12px;"><strong>1. Direct Send</strong>: know the nurse's email? Send them a free CE right from your dashboard. Takes 10 seconds.</p>
          <p style="font-size:14px;color:#0b1222;margin:0 0 12px;"><strong>2. QR Code</strong>: show the QR on your phone or leave a printed flyer. Nurses scan, enter email, get their CE.</p>
          <p style="font-size:14px;color:#0b1222;margin:0;"><strong>3. Bulk Send</strong>: got a list of contacts? Upload a CSV or select from your network and send to everyone at once.</p>
        </div>
        ${btn("Go to Dashboard →", `${APP_URL}/app`)}
      `);

    case "rep-welcome-3":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Need Help Getting Started?</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, I noticed you haven't sent your first CE yet. No pressure,
          just wanted to make sure everything's working for you.
        </p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          The quickest way to try it: add one professional to your network (just a name and email),
          pick any course, and hit send. They'll get a free accredited CE course in their inbox.
        </p>
        <p style="font-size:14px;color:#0d9488;font-weight:700;">
          And remember — your first CE is on us, so there's zero cost to see how it lands.
        </p>
        ${btn("Send Your First CE →", `${APP_URL}/app`)}
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          Have questions? Just reply to this email.
        </p>
      `);

    case "pro-welcome-0":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Welcome to Pulse, ${firstName}!</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          You now have access to free, nationally accredited CE courses. No cost, no catch.
          Here's how it works:
        </p>
        <ol style="font-size:14px;color:#3b4963;line-height:2;padding-left:20px;">
          <li><strong>Request a CE</strong>: tell us the topic and hours you need</li>
          <li><strong>A local rep sponsors it</strong>: hospice, home health, and rehab teams cover the cost</li>
          <li><strong>You complete it free</strong>: accredited, online, self-paced, certificate issued instantly</li>
        </ol>
        ${btn("Request Your First CE →", `${APP_URL}/app`, "#0d9488")}
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          Courses cover ethics, palliative care, mental health, chronic disease management, and more,
          approved for RNs, LPNs, MSWs, LCSWs, case managers, PTs, OTs, and SLPs.
        </p>
      `);

    case "pro-welcome-1":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Your First Free CE Is One Request Away</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, need CE hours before your next renewal? Open your dashboard,
          tap <strong>Request CE</strong>, and tell us the topic and hours you need.
          A local rep sponsors the course and you complete it free: accredited,
          online, and self-paced.
        </p>
        ${btn("Request a Free CE →", `${APP_URL}/app`, "#0d9488")}
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          The more specific your request, the faster it gets picked up.
        </p>
      `);

    case "pro-welcome-2":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Know a Rep? Get Your CE Faster</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, when you request a CE, you can invite a rep you already work with:
          a hospice, home health, or rehab rep who visits your facility. They'll get an email,
          join Pulse free, and sponsor your course. You get your CE faster, and they get to
          be the one who helped.
        </p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          No rep in mind? Just submit the request. Open requests are visible to local
          sponsors looking for professionals to support.
        </p>
        ${btn("Request a CE Course →", `${APP_URL}/app`, "#0d9488")}
      `);

    case "manager-welcome-0":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">Welcome to Pulse, ${firstName}!</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Pulse turns free CE courses into referral relationships for your whole team.
          Your reps send accredited CEs to the nurses, social workers, and case managers
          they call on — and get remembered when it's time to refer. Your dashboard shows
          it all in one place. Here's how to get your team going:
        </p>
        <ol style="font-size:14px;color:#3b4963;line-height:2;padding-left:20px;">
          <li><strong>Set up your company</strong>: open the Billing tab and add your company name — this unlocks rep invites</li>
          <li><strong>Generate your invite link</strong>: one click on "+ Invite Rep", then text or email it to your team</li>
          <li><strong>Watch the dashboard</strong>: CEs sent, network size, and redemption rate for every rep</li>
        </ol>
        <p style="font-size:14px;color:#0d9488;font-weight:700;margin:0 0 4px;">
          Each rep's first CE is on us — and nobody is ever billed unless a professional actually starts a course.
        </p>
        ${btn("Open Your Team Dashboard →", `${APP_URL}/app`)}
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          Your reps get their own guided first send the moment they join — nothing you need to train.
        </p>
      `);

    case "manager-welcome-1":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">The Fastest Way to Get Your Team On</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, most teams get going with one short message from their manager.
          Copy the note below, add your invite link from the dashboard, and send it to your reps:
        </p>
        <div style="background:#f6f5f0;border-left:3px solid #2455ff;border-radius:8px;padding:16px 20px;margin:16px 0;">
          <p style="font-size:14px;color:#0b1222;font-style:italic;line-height:1.7;margin:0;">
            "Team — we're trying Pulse. It lets you send free, accredited CE courses to the
            nurses and case managers you call on (they need the hours every renewal).
            Takes about 60 seconds per send, and it gives them a real reason to remember you.
            Join with this link: [your invite link]"
          </p>
        </div>
        <p style="font-size:14px;color:#3b4963;line-height:1.7;">
          Your invite link is one click away — open your dashboard and hit <strong>+ Invite Rep</strong>.
        </p>
        ${btn("Get Your Invite Link →", `${APP_URL}/app`)}
      `);

    case "manager-welcome-2":
      return wrap(`
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">What You'll See as Your Team Ramps</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, once your reps are on, your dashboard tracks the whole play for every rep:
        </p>
        <div style="background:#f6f5f0;border-radius:12px;padding:20px;margin:16px 0;">
          <p style="font-size:14px;color:#0b1222;margin:0 0 12px;"><strong>CEs sent this month</strong>: who's actually putting courses in front of professionals</p>
          <p style="font-size:14px;color:#0b1222;margin:0 0 12px;"><strong>Network size</strong>: how many professionals each rep has a line to</p>
          <p style="font-size:14px;color:#0b1222;margin:0;"><strong>Redemption rate</strong>: how often those CEs get opened and started — the best signal a relationship is forming</p>
        </div>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          <strong>Billing is simple:</strong> no subscriptions, no seats. A charge only happens when a
          professional actually starts a course a rep sponsored — and each rep's first CE is free.
          You choose who pays in the Billing tab: one monthly invoice for the whole company, or
          each rep pays for their own sends individually. Either way, you see all team usage.
        </p>
        ${btn("Review Your Billing Setup →", `${APP_URL}/app`)}
      `);

    // Personal, plain-text-style re-engagement emails (deliberately unbranded —
    // serif font, no logo, reply-driven). Only sent to reps with no CE sends.
    case "rep-reengage-14":
      return `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:540px;margin:0 auto;padding:32px 24px;color:#0b1222;font-size:16px;line-height:1.7;">
  <p>Hi ${firstName},</p>
  <p>Zach here, from the Pulse team. The first CE send is the hardest one — after that it's muscle memory. A few shortcuts that help:</p>
  <p><strong>Picking a course:</strong> ethics is the safe bet. Every license needs it, so it's never the wrong choice.</p>
  <p><strong>No email addresses yet?</strong> Print your QR flyer and let nurses come to you — they scan it at your next facility visit and claim a free CE on the spot.</p>
  <p><strong>Short on time?</strong> A send takes about a minute at <a href="${APP_URL}/app" style="color:#2455ff;">pulsereferrals.com/app</a> — and your first one is free.</p>
  <p>If anything was confusing or didn't work the way you expected, just reply and tell me — I read every response.</p>
  <p>Zach<br/><span style="color:#7a8ba8;font-size:14px;">Pulse Team · pulsereferrals.com</span></p>
</div>`;

    case "rep-reengage-21":
      return `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:540px;margin:0 auto;padding:32px 24px;color:#0b1222;font-size:16px;line-height:1.7;">
  <p>Hi ${firstName},</p>
  <p>This is the last email in this series, so I'll keep it short.</p>
  <p>Reps who send CEs get remembered. When a case manager gets free CE hours from you, you stop being another rep in the lobby. You're the one who helped with their license renewal. That's the whole play, and it starts with one send.</p>
  <p>If now isn't the right time, no hard feelings. Your account stays open and free, and everything will be right where you left it.</p>
  <p>But if you've got 60 seconds today: add one nurse, pick one course, hit send.</p>
  <p style="margin:24px 0;"><a href="${APP_URL}/app" style="display:inline-block;background:#2455ff;color:#fff;font-weight:700;padding:14px 32px;border-radius:10px;font-size:15px;text-decoration:none;font-family:'DM Sans',system-ui,sans-serif;">Send one CE →</a></p>
  <p>Zach<br/><span style="color:#7a8ba8;font-size:14px;">Pulse Team · pulsereferrals.com</span></p>
</div>`;

    // Manager re-engagement — same personal, unbranded style. Only sent to
    // managers whose org still has zero reps joined.
    case "manager-reengage-14":
      return `
<div style="font-family:Georgia,'Times New Roman',serif;max-width:540px;margin:0 auto;padding:32px 24px;color:#0b1222;font-size:16px;line-height:1.7;">
  <p>Hi ${firstName},</p>
  <p>Zach here, from the Pulse team. Getting the first rep onto Pulse is usually the only hard part — after that, teams tend to run on their own. A few things that help:</p>
  <p><strong>Sending the invite:</strong> open your dashboard, hit + Invite Rep, and text the link straight to one rep. Starting with your hungriest rep works best.</p>
  <p><strong>Explaining it to your team:</strong> one line does it — "Free accredited CEs you can send to the nurses and case managers you call on. They need the hours, you get remembered."</p>
  <p><strong>Want to see it work first?</strong> Reply to this email and I'll walk you through it.</p>
  <p>If anything was confusing or didn't work the way you expected, just reply and tell me — I read every response.</p>
  <p>Zach<br/><span style="color:#7a8ba8;font-size:14px;">Pulse Team · pulsereferrals.com</span></p>
</div>`;

    // Invitation to pilot test a new H.I.S. Cornerstone course (lib/pilot/invites.ts).
    // Sent only while hiscornerstone.com reports open spots; one per person, ever.
    case "pilot-invite": {
      const pilot = data.pilot;
      if (!pilot) return "";
      const courseList = pilot.courses
        .map((c) => `<li style="margin-bottom:4px;">${esc(c)}</li>`)
        .join("");
      return wrap(
        `
        <h1 style="font-size:22px;font-weight:800;margin:0 0 12px;">A free CE course, in exchange for your opinion</h1>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Hi ${firstName}, H.I.S. Cornerstone, the accredited provider behind the courses you get
          through Pulse, needs a few social workers and counselors to try its newest courses and
          say what they think. You take the course free, you keep the CE certificate, and your
          feedback shapes the final version.
        </p>
        <ol style="font-size:14px;color:#3b4963;line-height:1.9;padding-left:20px;">
          <li><strong>Pick a course</strong>: online and self-paced, about one to two hours</li>
          <li><strong>Note your exact times</strong>: reading and posttest, in minutes (the accrediting body asks for them)</li>
          <li><strong>Send a 5-minute feedback form</strong> when you finish</li>
        </ol>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          You get access the moment you sign up and have ${pilot.days} days to finish.
          Spots are limited.
        </p>
        ${btn("Claim a Spot →", pilot.signupUrl, "#0d9488")}
        <p style="font-size:14px;color:#3b4963;font-weight:700;margin:20px 0 6px;">Open now</p>
        <ul style="font-size:14px;color:#3b4963;line-height:1.6;padding-left:20px;margin:0;">${courseList}</ul>
        <p style="font-size:13px;color:#7a8ba8;margin-top:16px;">
          You will sign up and take the course on hiscornerstone.com, where Pulse courses are hosted.
          Questions? Just reply to this email.
        </p>
      `,
        `<br/>You are getting this because you have a Pulse account as a social worker. <a href="${pilot.unsubscribeUrl}" style="color:#7a8ba8;">Unsubscribe from offers like this</a>`
      );
    }

    // Two questions for a course (lib/rep-ask/invites.ts). Goes to professionals
    // whose request no rep has picked up yet; one per person, ever.
    case "rep-ask": {
      const ask = data.repAsk;
      if (!ask) return "";
      return wrap(
        `
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">Hi ${esc(firstName)},</p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          You asked for a sponsored continuing education course on Pulse, and no rep has picked it
          up yet. That is on us, not you. We need more reps on Pulse.
        </p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          You can help with that, and we will send you a free course today for doing it.
          Two questions, about a minute:
        </p>
        <ol style="font-size:15px;color:#3b4963;line-height:1.8;padding-left:20px;">
          <li>Which companies' reps visit your facility?</li>
          <li>Would your department take a continuing education lunch?</li>
        </ol>
        ${btn("Answer and pick my course →", ask.formUrl, "#0d9488")}
        <p style="font-size:14px;color:#3b4963;line-height:1.7;margin-top:16px;">
          We never give a rep or a company your name or your facility's name. We use the answers
          to find sponsors near you, and your request stays open either way.
        </p>
        <p style="font-size:15px;color:#3b4963;line-height:1.7;margin-bottom:0;">Zach<br/>Pulse</p>
      `,
        `<br/>You are getting this because you asked for a sponsored course on Pulse. <a href="${ask.unsubscribeUrl}" style="color:#7a8ba8;">Unsubscribe from offers like this</a>`
      );
    }

    default:
      return wrap(`
        <p style="font-size:15px;color:#3b4963;line-height:1.7;">
          Visit your Pulse dashboard to get started.
        </p>
        ${btn("Go to Dashboard →", `${APP_URL}/app`)}
      `);
  }
}
