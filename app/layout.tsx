import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { UtmCapture } from "@/components/analytics/UtmCapture";
import "./globals.css";

/*
 * SITE FONTS — this is the only place fonts are loaded.
 * Every page, dashboard and Tailwind class reads the two CSS variables set
 * here (--font-display, --font-body). To change the site's fonts, replace the
 * files in app/fonts/ and edit these two blocks; nothing else names a font.
 * (Email HTML in app/api and lib/ is separate: mail clients ignore web fonts.)
 *
 * Display: Newsreader. The weight range is deliberately capped at 500–600, so
 * older headings that still ask for 700–900 (font-black, fontWeight: 800 …)
 * render at 600 instead of going heavy. Use 500 for large headlines.
 * Body/UI: Hanken Grotesk, full 100–900 range.
 */
const fontDisplay = localFont({
  src: "./fonts/Newsreader-latin.woff2",
  weight: "500 600",
  style: "normal",
  variable: "--font-display",
  display: "swap",
  fallback: ["Georgia", "serif"],
  adjustFontFallback: "Times New Roman",
});

const fontBody = localFont({
  src: [
    { path: "./fonts/HankenGrotesk-latin.woff2", weight: "100 900", style: "normal" },
    { path: "./fonts/HankenGrotesk-latin-italic.woff2", weight: "100 900", style: "italic" },
  ],
  variable: "--font-body",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
  adjustFontFallback: "Arial",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://pulsereferrals.com"),
  title: "Pulse — Free CE Courses for Healthcare Pros | Referral Tools for Sales Teams",
  description:
    "Free, nationally accredited CE courses for nurses, social workers, case managers, PTs, OTs, and SLPs. CE distribution, QR codes, branded flyers, and network tools for hospice, home health & rehab sales teams.",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
};

const orgJsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://pulsereferrals.com/#organization",
      name: "Pulse",
      alternateName: "Pulse Referrals",
      url: "https://pulsereferrals.com",
      logo: "https://pulsereferrals.com/favicon.svg",
      description:
        "Free, nationally accredited continuing education for healthcare professionals — nurses, social workers, and case managers — sponsored by hospice, home health, and rehab sales teams.",
      sameAs: ["https://www.linkedin.com/company/pulsereferrals"],
      provider: { "@id": "https://pulsereferrals.com/#his-cornerstone" },
    },
    {
      "@type": "EducationalOrganization",
      "@id": "https://pulsereferrals.com/#his-cornerstone",
      name: "H.I.S. Cornerstone Continuing Education",
      description:
        "Nationally accredited continuing education provider — ANCC-accredited provider and ASWB ACE provider #2082 — serving healthcare professionals since 2007.",
      foundingDate: "2007",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${fontDisplay.variable} ${fontBody.variable}`}>
      <body className="min-h-screen antialiased">
        {children}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd) }}
        />
        <UtmCapture />
        <Analytics />
      </body>
    </html>
  );
}
