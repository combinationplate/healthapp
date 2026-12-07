"use client";

import { useEffect, useRef, useState } from "react";
import {
  CLAIM_EVENT,
  clearPendingClaim,
  markClaimDone,
  readPendingClaim,
  type PendingClaim as Claim,
} from "@/lib/demand/pending-claim";

type Result = { kind: "claimed" | "taken"; claim: Claim };

/**
 * Finishes a "Claim this intro" that was started on /demand before the visitor
 * had an account. Rendered above the dashboard by app/(app)/app/page.tsx, after
 * the profile exists, so the claim API can see the rep role.
 *
 * Inline styles only (dashboard rule: Tailwind classes built at runtime get
 * purged in production).
 */
export function PendingClaim({ role }: { role: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const claim = readPendingClaim();
    if (!claim) return;
    if (role !== "rep" && role !== "manager") {
      // A professional clicked "Claim". Nothing to finish.
      clearPendingClaim();
      return;
    }

    (async () => {
      try {
        const res = await fetch("/api/demand/claim", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ requestId: claim.id }),
        });
        if (res.ok) {
          clearPendingClaim();
          markClaimDone();
          setResult({ kind: "claimed", claim });
          window.dispatchEvent(new CustomEvent(CLAIM_EVENT, { detail: { ok: true } }));
        } else if (res.status === 409) {
          clearPendingClaim();
          markClaimDone();
          setResult({ kind: "taken", claim });
          window.dispatchEvent(new CustomEvent(CLAIM_EVENT, { detail: { ok: false } }));
        } else if (res.status === 400 || res.status === 403) {
          clearPendingClaim();
        }
        // 401 / 5xx: keep it and try again on the next dashboard load.
      } catch {
        // offline: keep it for the next load
      }
    })();
  }, [role]);

  if (!result) return null;

  const what = [result.claim.discipline, result.claim.metro].filter(Boolean).join(" in ");
  const ok = result.kind === "claimed";

  return (
    <div
      role="status"
      style={{
        background: ok ? "#ecfdf5" : "#fff7ed",
        borderBottom: `1px solid ${ok ? "#99f6e4" : "#fed7aa"}`,
        color: "#0b1222",
        fontFamily: "var(--font-body), system-ui, sans-serif",
        fontSize: "14px",
        lineHeight: 1.5,
        padding: "12px 20px",
        display: "flex",
        gap: "16px",
        alignItems: "flex-start",
        justifyContent: "center",
      }}
    >
      <div style={{ maxWidth: "860px" }}>
        {ok ? (
          <>
            <strong>You claimed the request{what ? ` (${what})` : ""}.</strong> It is at the top of your Requests
            tab, marked Direct. Press Send CE there to sponsor the course. Your first opened course is free.
          </>
        ) : (
          <>
            <strong>Someone else claimed that request{what ? ` (${what})` : ""} while you were signing up.</strong>{" "}
            Other open requests are in your Requests tab.
          </>
        )}
      </div>
      <button
        type="button"
        onClick={() => setResult(null)}
        aria-label="Dismiss"
        style={{
          flexShrink: 0,
          border: "none",
          background: "transparent",
          color: "#3b4963",
          fontSize: "18px",
          lineHeight: 1,
          cursor: "pointer",
          padding: "2px 4px",
        }}
      >
        ×
      </button>
    </div>
  );
}
