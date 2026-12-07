import { MetadataRoute } from "next";
import { getAllPosts } from "@/lib/blog";
import { getLiveDisciplines, getPublishableRequirements } from "@/lib/ce-requirements";
import { AUDIENCES, HUB } from "@/lib/seo/in-service";
import { SPONSOR_HUB_PATH, SPONSOR_LAST_MODIFIED, allSponsorPages } from "@/lib/seo/sponsorship";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://pulsereferrals.com";
  // Fixed date for static pages — bump manually when a static page meaningfully changes.
  const lastModified = new Date("2026-08-07");
  // 2026-09-05: pricing-clarity pass (homepage, how-it-works) + new /pricing and /for-sales-teams.
  const pricingPass = new Date("2026-09-05");
  // 2026-10-02: in-service copy pass on /for-sales-teams + new /in-service-ideas hub and spokes.
  const inServicePass = new Date("2026-10-02");
  // 2026-11-11: CEU-sponsorship hub, guides and industry pages; /about, /privacy, /terms;
  // /demand now renders per request.
  const sponsorPass = new Date(SPONSOR_LAST_MODIFIED);
  // /about, /privacy, /terms were written 2026-11-11 and have not changed since.
  const legalPass = new Date("2026-11-11");

  const staticPages: MetadataRoute.Sitemap = [
    { url: base, lastModified: pricingPass, changeFrequency: "weekly", priority: 1.0 },
    { url: `${base}/free-ce-for-nurses`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/free-ce-for-social-workers`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/free-ce-for-case-managers`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/free-ce-for-therapists`, lastModified, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/for-sales-teams`, lastModified: inServicePass, changeFrequency: "monthly", priority: 0.9 },
    { url: `${base}/${HUB.slug}`, lastModified: inServicePass, changeFrequency: "monthly", priority: 0.8 },
    ...AUDIENCES.map((a) => ({
      url: `${base}/${HUB.slug}/${a.slug}`,
      lastModified: inServicePass,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
    ...allSponsorPages().map((pg) => ({
      url: `${base}${pg.path}`,
      lastModified: sponsorPass,
      changeFrequency: "monthly" as const,
      priority: pg.path === SPONSOR_HUB_PATH ? 0.9 : 0.8,
    })),
    { url: `${base}/pricing`, lastModified: pricingPass, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/how-it-works`, lastModified: pricingPass, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/accreditation`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    { url: `${base}/demand`, lastModified: sponsorPass, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/blog`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/about`, lastModified: legalPass, changeFrequency: "yearly", priority: 0.4 },
    { url: `${base}/contact`, lastModified, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/privacy`, lastModified: legalPass, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/terms`, lastModified: legalPass, changeFrequency: "yearly", priority: 0.2 },
    { url: `${base}/signup`, lastModified, changeFrequency: "yearly", priority: 0.5 },
    { url: `${base}/login`, lastModified, changeFrequency: "yearly", priority: 0.2 },
  ];

  const posts: MetadataRoute.Sitemap = getAllPosts().map((post) => ({
    url: `${base}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // /free-ce/[discipline]/[state] — verified states only (getPublishableRequirements
  // filters lastVerified: null, matching page generation). Hub lastmod = newest
  // verification date in that discipline.
  const freeCe: MetadataRoute.Sitemap = getLiveDisciplines().flatMap((discipline) => {
    const states = getPublishableRequirements(discipline);
    const newest = states.reduce(
      (max, r) => (r.lastVerified && r.lastVerified > max ? r.lastVerified : max),
      "2026-07-30"
    );
    return [
      {
        url: `${base}/free-ce/${discipline}`,
        lastModified: new Date(newest),
        changeFrequency: "weekly" as const,
        priority: 0.8,
      },
      ...states.map((r) => ({
        url: `${base}/free-ce/${discipline}/${r.slug}`,
        lastModified: r.lastVerified ? new Date(r.lastVerified) : lastModified,
        changeFrequency: "monthly" as const,
        priority: 0.7,
      })),
    ];
  });

  return [...staticPages, ...freeCe, ...posts];
}
