"use client";

import { useState, type CSSProperties, type FormEvent } from "react";

/**
 * The form on /two-questions. Inline styles only, like the dashboards.
 * It posts to /api/rep-ask with the personal link's token.
 */

type Course = { id: string; name: string; hours: number };
type Lunch = "yes" | "maybe" | "no";

const MAX_COMPANIES = 6;

const ink = "#0b1222";
const soft = "#3b4963";
const muted = "#7a8ba8";
const teal = "#0d9488";
const line = "rgba(11,18,34,0.14)";

const h1: CSSProperties = {
  fontFamily: "var(--font-display), Georgia, serif",
  fontSize: "26px",
  fontWeight: 500,
  lineHeight: 1.2,
  letterSpacing: "-0.01em",
  color: ink,
  margin: "0 0 10px",
};
const para: CSSProperties = { fontSize: "15px", lineHeight: 1.65, color: soft, margin: "0 0 12px" };
const legend: CSSProperties = { fontSize: "16px", fontWeight: 700, color: ink, padding: 0, marginBottom: "4px", lineHeight: 1.4 };
const help: CSSProperties = { fontSize: "13px", lineHeight: 1.55, color: muted, margin: "0 0 10px" };
const fieldset: CSSProperties = { border: 0, padding: 0, margin: "0 0 26px", minWidth: 0 };
const input: CSSProperties = {
  width: "100%",
  boxSizing: "border-box",
  fontFamily: "inherit",
  fontSize: "16px",
  color: ink,
  background: "#ffffff",
  border: `1px solid ${line}`,
  borderRadius: "10px",
  padding: "11px 12px",
  marginBottom: "8px",
};

export function TwoQuestionsForm({
  u,
  t,
  firstName,
  courses,
  source,
}: {
  u: string;
  t: string;
  firstName: string;
  courses: Course[];
  source: "email" | "dashboard";
}) {
  const [companies, setCompanies] = useState<string[]>(["", "", ""]);
  const [noReps, setNoReps] = useState(false);
  const [lunch, setLunch] = useState<Lunch | "">("");
  const [headcount, setHeadcount] = useState("");
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<null | { courseSent: boolean; courseName: string; preview: boolean }>(null);

  const setCompany = (i: number, value: string) => {
    setError("");
    setCompanies((prev) => prev.map((c, idx) => (idx === i ? value : c)));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const named = companies.map((c) => c.trim()).filter(Boolean);
    if (named.length === 0 && !noReps) {
      setError("Name at least one company, or tick the box if no reps visit.");
      return;
    }
    if (!lunch) {
      setError("Pick yes, maybe or no for the lunch question.");
      return;
    }
    if (!courseId) {
      setError("Pick the course you want.");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/rep-ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          u,
          t,
          companies: named,
          noReps,
          lunch,
          headcount: lunch === "no" || headcount === "" ? null : Number(headcount),
          courseId,
          source,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        message?: string;
        courseSent?: boolean;
        courseName?: string;
        preview?: boolean;
      };
      if (!res.ok || !data.success) {
        setError(data.message || "Something went wrong. Please try again.");
        return;
      }
      setDone({ courseSent: data.courseSent !== false, courseName: data.courseName ?? "", preview: data.preview === true });
    } catch {
      setError("We could not reach Pulse. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <h1 style={h1}>{done.courseSent ? "Done. Your course is on its way." : "Got it. Thank you."}</h1>
        {done.preview ? (
          <p style={para}>Preview only: nothing was saved and no course was sent. A real person sees the message below.</p>
        ) : null}
        {done.courseSent ? (
          <p style={para}>
            We sent {done.courseName && !done.preview ? <strong>{done.courseName}</strong> : "your course"} to the email on
            your Pulse account. Look for &ldquo;Your course from Pulse&rdquo; in the next few minutes. It is also under
            My Courses when you log in.
          </p>
        ) : (
          <p style={para}>
            Your answers are saved. Your course will be in your inbox within one business day.
          </p>
        )}
        <p style={para}>Your request for a sponsored course stays open, and your answers help us find a sponsor near you.</p>
        <p style={{ ...para, marginBottom: 0 }}>
          <a href="/app" style={{ color: teal, fontWeight: 600 }}>
            Go to My Courses
          </a>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <h1 style={h1}>Two questions, then your course</h1>
      <p style={{ ...para, marginBottom: "24px" }}>
        {firstName ? `Hi ${firstName}. ` : ""}No rep has picked up your request yet, so this course is on us. Your
        answers help us find sponsors near you.
      </p>

      <fieldset style={fieldset}>
        <legend style={legend}>1. Which companies&rsquo; reps visit your facility?</legend>
        <p style={help}>
          Home health, hospice, medical equipment, pharmacy, anyone who stops by. Company names only. We do not need the
          rep&rsquo;s name.
        </p>
        {companies.map((value, i) => (
          <input
            key={i}
            type="text"
            value={value}
            onChange={(e) => setCompany(i, e.target.value)}
            disabled={noReps}
            maxLength={80}
            autoComplete="off"
            aria-label={`Company ${i + 1}`}
            placeholder={i === 0 ? "Company name" : "Another company (optional)"}
            style={{ ...input, opacity: noReps ? 0.5 : 1 }}
          />
        ))}
        {companies.length < MAX_COMPANIES && !noReps ? (
          <button
            type="button"
            onClick={() => setCompanies((prev) => [...prev, ""])}
            style={{
              fontFamily: "inherit",
              fontSize: "14px",
              fontWeight: 600,
              color: teal,
              background: "none",
              border: 0,
              padding: "6px 0",
              cursor: "pointer",
            }}
          >
            + Add another
          </button>
        ) : null}
        <label style={{ display: "flex", alignItems: "center", gap: "10px", fontSize: "15px", color: soft, marginTop: "8px", cursor: "pointer" }}>
          <input
            type="checkbox"
            checked={noReps}
            onChange={(e) => {
              setError("");
              setNoReps(e.target.checked);
            }}
            style={{ width: "18px", height: "18px", accentColor: teal }}
          />
          No reps visit us
        </label>
      </fieldset>

      <fieldset style={fieldset}>
        <legend style={legend}>2. Would your department take a continuing education lunch?</legend>
        <p style={help}>A rep brings lunch, and everyone gets a free accredited course to take online.</p>
        <div role="radiogroup" aria-label="Continuing education lunch" style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          {(["yes", "maybe", "no"] as Lunch[]).map((value) => {
            const on = lunch === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => {
                  setError("");
                  setLunch(value);
                }}
                style={{
                  flex: "1 1 90px",
                  fontFamily: "inherit",
                  fontSize: "15px",
                  fontWeight: 600,
                  color: on ? "#ffffff" : ink,
                  background: on ? teal : "#ffffff",
                  border: `1px solid ${on ? teal : line}`,
                  borderRadius: "10px",
                  padding: "11px 10px",
                  cursor: "pointer",
                }}
              >
                {value === "yes" ? "Yes" : value === "maybe" ? "Maybe" : "No"}
              </button>
            );
          })}
        </div>
        {lunch === "yes" || lunch === "maybe" ? (
          <label style={{ display: "block", fontSize: "14px", color: soft, marginTop: "12px" }}>
            About how many people? (optional)
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              value={headcount}
              onChange={(e) => setHeadcount(e.target.value)}
              style={{ ...input, maxWidth: "140px", display: "block", marginTop: "6px", marginBottom: 0 }}
            />
          </label>
        ) : null}
      </fieldset>

      <fieldset style={fieldset}>
        <legend style={legend}>Pick your course</legend>
        <p style={help}>Online and self-paced. We email it to the address on your Pulse account.</p>
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          aria-label="Course"
          style={{ ...input, marginBottom: 0 }}
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.hours} credit hour{c.hours === 1 ? "" : "s"})
            </option>
          ))}
        </select>
      </fieldset>

      {error ? (
        <p role="alert" style={{ fontSize: "14px", color: "#b42318", background: "#fef3f2", borderRadius: "8px", padding: "10px 12px", margin: "0 0 14px" }}>
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={busy}
        style={{
          width: "100%",
          fontFamily: "inherit",
          fontSize: "16px",
          fontWeight: 700,
          color: "#ffffff",
          background: teal,
          border: 0,
          borderRadius: "10px",
          padding: "14px 20px",
          cursor: busy ? "default" : "pointer",
          opacity: busy ? 0.7 : 1,
        }}
      >
        {busy ? "Sending your course…" : "Send my course"}
      </button>

      <p style={{ fontSize: "13px", lineHeight: 1.6, color: muted, margin: "16px 0 0" }}>
        What we do with this: we contact those companies and tell them clinicians near them want sponsored continuing
        education. We never give them your name or your facility&rsquo;s name. If you say yes to a lunch and a rep offers
        to host one, we email you first. Nothing about your department is shared until you say so.
      </p>
    </form>
  );
}
