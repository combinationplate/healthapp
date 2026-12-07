"use client";

import Link from "next/link";
import Container from "@/components/ui/Container";

export default function Hero() {
  return (
    <section className="relative overflow-x-hidden bg-cream pb-20 pt-[100px] [background:radial-gradient(ellipse_70%_55%_at_25%_15%,var(--blue-glow),transparent),radial-gradient(ellipse_55%_45%_at_80%_75%,var(--teal-glow),transparent),var(--cream)]">
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-[100px] bg-gradient-to-b from-transparent to-white" />
      <Container className="relative z-10">
        <div className="mx-auto max-w-[860px] text-center">
          <div className="mb-7 inline-flex items-center gap-2 rounded-[40px] border border-[var(--border)] bg-white px-5 py-2 text-[13px] font-semibold text-ink-soft shadow-[0_2px_12px_rgba(0,0,0,.04)]">
            <span className="font-bold text-teal">Free</span> Accredited CE courses for nurses, social workers, case managers &amp; therapists
          </div>
          <h1 className="mb-6 font-serif text-[clamp(38px,5.5vw,62px)] font-medium leading-[1.06] tracking-[-.02em] text-balance">
            Free CEs for Healthcare Pros.<br /><span className="text-blue">Referrals for Sales Teams.</span>
          </h1>
          <p className="mx-auto mb-10 max-w-[680px] text-[19px] leading-[1.7] text-ink-soft">
            Every nurse, social worker, case manager, and therapist needs continuing education — but most facilities don&apos;t pay for it. Pulse gives healthcare professionals free, accredited CE courses, and gives hospice, home health, and rehab sales teams the referral relationships that come with sponsoring them.
          </p>
          <div className="mx-auto mb-10 grid max-w-[720px] gap-3 text-left sm:grid-cols-2">
            <div className="rounded-[var(--r-lg)] border border-[rgba(13,148,136,.18)] bg-white/80 px-5 py-4">
              <div className="text-[12px] font-bold uppercase tracking-[.08em] text-teal">Healthcare professionals</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">Always free. No card, no catch.</div>
            </div>
            <div className="rounded-[var(--r-lg)] border border-[rgba(36,85,255,.18)] bg-white/80 px-5 py-4">
              <div className="text-[12px] font-bold uppercase tracking-[.08em] text-blue">Sales teams</div>
              <div className="mt-1 text-[15px] font-semibold text-ink">
                Accredited CE for your in-services and field visits. $15 per CE, billed only when it&apos;s opened. First one on us.
              </div>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-3.5">
            <Link
              href="/signup?type=hcp"
              className="inline-flex items-center gap-2 rounded-[var(--r)] bg-teal px-9 py-4 text-base font-bold text-white shadow-glow-teal transition-all hover:bg-teal-dark hover:shadow-[0_8px_32px_rgba(13,148,136,.3)] hover:-translate-y-0.5"
            >
              Get Free CE Courses
            </Link>
            <Link
              href="/for-sales-teams"
              className="inline-flex items-center gap-2 rounded-[var(--r)] border-2 border-[var(--border)] bg-white px-9 py-4 text-base font-bold text-ink transition-colors hover:border-blue hover:text-blue"
            >
              I&apos;m a Sales Rep →
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
