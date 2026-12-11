import type { CSSProperties } from "react";

/**
 * Admin view of the "two questions for a course" answers (lib/rep-ask).
 * No client code: the three lists open and close with <details>.
 *
 * These are leads. A professional's name and facility never go to a
 * company; a department is named to a rep only after the rep commits to
 * hosting and the professional has said yes by email.
 */

export type RepAskRow = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  discipline: string;
  facility: string;
  city: string;
  state: string;
  companies: string[];
  no_reps_visit: boolean;
  lunch: string;
  headcount: number | null;
  course_name: string;
  course_sent: boolean;
  send_error: string;
  source: string;
};

const th: CSSProperties = {
  textAlign: "left",
  fontSize: "11px",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  color: "#7a8ba8",
  padding: "8px 10px",
  borderBottom: "1px solid rgba(11,18,34,0.08)",
  whiteSpace: "nowrap",
};
const td: CSSProperties = {
  fontSize: "13px",
  color: "#3b4963",
  padding: "8px 10px",
  borderBottom: "1px solid rgba(11,18,34,0.05)",
  verticalAlign: "top",
};
const summary: CSSProperties = {
  cursor: "pointer",
  fontSize: "14px",
  fontWeight: 700,
  color: "#0b1222",
  padding: "10px 0",
};
const tableWrap: CSSProperties = { overflowX: "auto", marginBottom: "8px" };
const table: CSSProperties = { width: "100%", borderCollapse: "collapse" };

/** "Acme Home Health, Inc." and "acme home health" count as one company. */
function companyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9 ]+/g, " ")
    .replace(/\b(inc|llc|ltd|corp|co|company|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function day(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function RepAskLog({ rows }: { rows: RepAskRow[] }) {
  const companies = new Map<string, { name: string; count: number; places: Map<string, number> }>();
  for (const r of rows) {
    const place = [r.city, r.state].filter(Boolean).join(", ") || "location not given";
    for (const c of r.companies) {
      const key = companyKey(c) || c.toLowerCase();
      const entry = companies.get(key) ?? { name: c, count: 0, places: new Map<string, number>() };
      entry.count++;
      entry.places.set(place, (entry.places.get(place) ?? 0) + 1);
      companies.set(key, entry);
    }
  }
  const companyRows = [...companies.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const lunchRows = rows.filter((r) => r.lunch === "yes" || r.lunch === "maybe");
  const unsent = rows.filter((r) => !r.course_sent);

  return (
    <section
      style={{
        background: "#ffffff",
        border: "1px solid rgba(11,18,34,0.08)",
        borderRadius: "14px",
        padding: "18px 20px",
        marginBottom: "24px",
      }}
    >
      <h2
        style={{
          fontFamily: "var(--font-display), Georgia, serif",
          fontSize: "18px",
          fontWeight: 800,
          color: "#0b1222",
          margin: "0 0 4px",
        }}
      >
        Two questions: rep leads from professionals
      </h2>
      <p style={{ fontSize: "13px", color: "#7a8ba8", margin: "0 0 10px", lineHeight: 1.5 }}>
        {rows.length === 0
          ? "No answers yet. They show up here as professionals answer the two-question form."
          : `${rows.length} answered · ${companyRows.length} companies named · ${lunchRows.length} open to a continuing education lunch` +
            (unsent.length ? ` · ${unsent.length} still owed a course` : "")}
      </p>

      {unsent.length > 0 && (
        <p style={{ fontSize: "13px", color: "#b42318", background: "#fef3f2", borderRadius: "8px", padding: "8px 12px", margin: "0 0 10px", lineHeight: 1.5 }}>
          Send these by hand from the house account: {unsent.map((r) => `${r.name} (${r.email}) wants ${r.course_name || "a course"}`).join("; ")}
        </p>
      )}

      {rows.length > 0 && (
        <>
          <details open>
            <summary style={summary}>Companies named ({companyRows.length})</summary>
            <div style={tableWrap}>
              <table style={table}>
                <thead>
                  <tr>
                    <th style={th}>Company</th>
                    <th style={th}>Named by</th>
                    <th style={th}>Where</th>
                  </tr>
                </thead>
                <tbody>
                  {companyRows.map((c) => (
                    <tr key={c.name}>
                      <td style={{ ...td, fontWeight: 600, color: "#0b1222" }}>{c.name}</td>
                      <td style={td}>{c.count}</td>
                      <td style={td}>
                        {[...c.places.entries()].map(([place, n]) => (n > 1 ? `${place} (${n})` : place)).join("; ")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <details open>
            <summary style={summary}>Open to a continuing education lunch ({lunchRows.length})</summary>
            <div style={tableWrap}>
              <table style={table}>
                <thead>
                  <tr>
                    <th style={th}>Answer</th>
                    <th style={th}>People</th>
                    <th style={th}>Facility</th>
                    <th style={th}>Where</th>
                    <th style={th}>Contact</th>
                  </tr>
                </thead>
                <tbody>
                  {lunchRows.map((r) => (
                    <tr key={r.id}>
                      <td style={{ ...td, fontWeight: 600, color: r.lunch === "yes" ? "#0d9488" : "#92400E" }}>
                        {r.lunch === "yes" ? "Yes" : "Maybe"}
                      </td>
                      <td style={td}>{r.headcount ?? ""}</td>
                      <td style={td}>{r.facility}</td>
                      <td style={td}>{[r.city, r.state].filter(Boolean).join(", ")}</td>
                      <td style={td}>
                        {r.name}
                        <br />
                        <span style={{ color: "#7a8ba8" }}>{r.email}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>

          <details>
            <summary style={summary}>All answers ({rows.length})</summary>
            <div style={tableWrap}>
              <table style={table}>
                <thead>
                  <tr>
                    <th style={th}>Date</th>
                    <th style={th}>Professional</th>
                    <th style={th}>Facility</th>
                    <th style={th}>Companies</th>
                    <th style={th}>Lunch</th>
                    <th style={th}>Course</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td style={{ ...td, whiteSpace: "nowrap" }}>{day(r.created_at)}</td>
                      <td style={td}>
                        {r.name}
                        <br />
                        <span style={{ color: "#7a8ba8" }}>
                          {r.email}
                          {r.discipline ? ` · ${r.discipline}` : ""}
                        </span>
                      </td>
                      <td style={td}>
                        {r.facility}
                        <br />
                        <span style={{ color: "#7a8ba8" }}>{[r.city, r.state].filter(Boolean).join(", ")}</span>
                      </td>
                      <td style={td}>{r.no_reps_visit ? "None visit" : r.companies.join("; ")}</td>
                      <td style={td}>
                        {r.lunch}
                        {r.headcount ? ` (${r.headcount})` : ""}
                      </td>
                      <td style={td}>
                        {r.course_name}
                        {!r.course_sent && (
                          <>
                            <br />
                            <span style={{ color: "#b42318" }}>Not sent{r.send_error ? `: ${r.send_error}` : ""}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
}
