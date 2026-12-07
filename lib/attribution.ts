/**
 * Campaign tags (utm_source / utm_medium / utm_campaign) from a landing URL,
 * kept in the browser so they survive the click from a landing page to signup.
 *
 * Client-only. Every storage call is wrapped: private windows and locked-down
 * browsers throw on localStorage, and a missing tag must never break a page.
 *
 * Used by: components/analytics/UtmCapture.tsx (saves), app/(auth)/signup/page.tsx (reads).
 */
export type Utm = { source?: string; medium?: string; campaign?: string };

const KEY = "pulse_utm";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

/** Lowercase, and only characters that are safe to print in an email or a URL. */
export function cleanTag(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, "")
    .slice(0, 64);
}

/** Save tags from a query string such as window.location.search. Latest link wins. */
export function captureUtm(search: string): void {
  try {
    const q = new URLSearchParams(search);
    const utm: Utm = {
      source: cleanTag(q.get("utm_source")) || undefined,
      medium: cleanTag(q.get("utm_medium")) || undefined,
      campaign: cleanTag(q.get("utm_campaign")) || undefined,
    };
    if (!utm.source && !utm.medium && !utm.campaign) return;
    window.localStorage.setItem(KEY, JSON.stringify({ ...utm, at: Date.now() }));
  } catch {
    // ignore
  }
}

/** Tags saved in the last 30 days, or null. */
export function readUtm(): Utm | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Utm & { at?: number };
    if (!v.at || Date.now() - v.at > MAX_AGE_MS) return null;
    const utm: Utm = {
      source: cleanTag(v.source) || undefined,
      medium: cleanTag(v.medium) || undefined,
      campaign: cleanTag(v.campaign) || undefined,
    };
    return utm.source || utm.medium || utm.campaign ? utm : null;
  } catch {
    return null;
  }
}

/** "cold / email / bh-pilot-nc" for alerts. Empty string when there are no tags. */
export function utmLabel(utm: Utm | null): string {
  if (!utm) return "";
  return [utm.source, utm.medium, utm.campaign].filter(Boolean).join(" / ");
}
