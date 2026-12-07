/**
 * "Claim this intro" for a visitor who is not signed in.
 *
 * The claim needs a rep account, so /demand sends the visitor to signup. This
 * keeps the request they picked in the browser, and the dashboard finishes the
 * claim on first load (components/app/PendingClaim.tsx).
 *
 * Client-only. Holds nothing private: the request id plus the discipline and
 * metro already shown on the public card.
 */
export type PendingClaim = { id: string; discipline?: string; metro?: string };

const KEY = "pulse_pending_claim";
const DONE_KEY = "pulse_claim_done";
const MAX_AGE_MS = 3 * 24 * 60 * 60 * 1000;

export function savePendingClaim(claim: PendingClaim): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...claim, at: Date.now() }));
  } catch {
    // ignore
  }
}

export function readPendingClaim(): PendingClaim | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as PendingClaim & { at?: number };
    if (!v.id || !v.at || Date.now() - v.at > MAX_AGE_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return { id: v.id, discipline: v.discipline, metro: v.metro };
  } catch {
    return null;
  }
}

export function clearPendingClaim(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** Set for this browser tab once a claim went through after signup or login. */
export function markClaimDone(): void {
  try {
    window.sessionStorage.setItem(DONE_KEY, "1");
  } catch {
    // ignore
  }
}

/**
 * True when this visitor arrived to claim a request: one is still waiting, or
 * one was just completed in this tab. The rep dashboard uses it to open the
 * Requests tab instead of the generic first-send prompt.
 */
export function arrivedToClaim(): boolean {
  try {
    return window.sessionStorage.getItem(DONE_KEY) === "1" || readPendingClaim() !== null;
  } catch {
    return false;
  }
}

/** Fired on window after a claim attempt finishes. detail: { ok: boolean }. */
export const CLAIM_EVENT = "pulse:claim";
