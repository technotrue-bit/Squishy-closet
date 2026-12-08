// The game checklist gate. docs/game-audit/terms.json is the full professional vocabulary (308 terms in 19
// sections). docs/game-audit/GAME-AUDIT.md must give every one of them a verdict with evidence: HAVE (where it
// lives), PARTIAL or MISSING (what is left), or N/A (why it does not fit this game). A term with no row, a row with
// no evidence, or an N/A with no reason fails `npm run check`, so nothing on the list is ever silently skipped.

import { describe, expect, it } from "vitest";
import terms from "../docs/game-audit/terms.json";
import audit from "../docs/game-audit/GAME-AUDIT.md?raw";

const STATUSES = ["HAVE", "PARTIAL", "MISSING", "N/A"] as const;

interface Row {
  section: string;
  term: string;
  status: string;
  evidence: string;
  note: string;
}

function rows(md: string): Row[] {
  const out: Row[] = [];
  let section = "";
  for (const line of md.split("\n")) {
    if (line.startsWith("## ")) section = line.slice(3).trim();
    if (section === "Totals") break; // the tally tables, not verdicts
    if (!line.startsWith("|")) continue;
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (cells.length < 4 || /^[-: ]+$/.test(cells[0]) || cells[0].toLowerCase() === "term") continue;
    out.push({ section, term: cells[0].replace(/\*/g, ""), status: cells[1].replace(/\*/g, ""), evidence: cells[2], note: cells[3] });
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

describe("game checklist", () => {
  const all = rows(audit);
  const byTerm = new Map<string, Row[]>();
  for (const r of all) byTerm.set(norm(r.term), [...(byTerm.get(norm(r.term)) ?? []), r]);

  it("has all 308 terms", () => {
    expect(terms.length).toBe(308);
  });

  it("gives every term exactly one verdict, in its own section", () => {
    const missing = terms.filter((t) => !byTerm.has(norm(t.term))).map((t) => `${t.section}: ${t.term}`);
    expect(missing).toEqual([]);
    for (const t of terms) {
      const found = (byTerm.get(norm(t.term)) ?? []).filter((r) => r.section === t.section);
      expect(found.length, `${t.section}: ${t.term}`).toBe(1);
    }
  });

  it("uses only the known statuses, with evidence, and a reason for every N/A", () => {
    const bad: string[] = [];
    for (const r of all) {
      const status = STATUSES.find((s) => r.status.toUpperCase().startsWith(s));
      if (!status) bad.push(`${r.term}: status "${r.status}"`);
      if (!r.evidence || r.evidence === "-") bad.push(`${r.term}: no evidence`);
      // An N/A must say why (in the evidence column): "none found" is not a reason.
      if (status === "N/A" && (r.evidence.length < 8 || /^none( found)?$/i.test(r.evidence))) bad.push(`${r.term}: N/A without a reason`);
    }
    expect(bad).toEqual([]);
  });
});
