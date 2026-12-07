// Labels and small calculations for the stats UI (prd.md 5.2 P2–P4; appflow.md 9, 10; design.md
// 10.4, 11.1; step 4.2). Pure, so the server pages and /dev/design share it and Vitest checks it.

/** The career stats of prd.md P2, as v_player_career_stats / v_player_tournament_stats give them. */
export type StatTotals = {
  appearances: number;
  starts: number;
  goals: number;
  assists: number;
  cleanSheets: number;
  saves: number;
  motm: number;
  bestDefender: number;
  yellows: number;
  reds: number;
};

export type StatKey = keyof StatTotals;

/** prd.md P2 order. */
export const STAT_KEYS: readonly StatKey[] = [
  "appearances",
  "starts",
  "goals",
  "assists",
  "cleanSheets",
  "saves",
  "motm",
  "bestDefender",
  "yellows",
  "reds",
];

export const STAT_LABELS: Record<StatKey, string> = {
  appearances: "Appearances",
  starts: "Starts",
  goals: "Goals",
  assists: "Assists",
  cleanSheets: "Clean sheets",
  saves: "Saves",
  motm: "Man of the Match",
  bestDefender: "Best Defender",
  yellows: "Yellow cards",
  reds: "Red cards",
};

/** A view row (snake_case, nullable as the generated types say) → totals; missing numbers are 0. */
export function toStatTotals(row: {
  appearances: number | null;
  starts: number | null;
  goals: number | null;
  assists: number | null;
  clean_sheets: number | null;
  saves: number | null;
  motm: number | null;
  best_defender: number | null;
  yellows: number | null;
  reds: number | null;
}): StatTotals {
  return {
    appearances: row.appearances ?? 0,
    starts: row.starts ?? 0,
    goals: row.goals ?? 0,
    assists: row.assists ?? 0,
    cleanSheets: row.clean_sheets ?? 0,
    saves: row.saves ?? 0,
    motm: row.motm ?? 0,
    bestDefender: row.best_defender ?? 0,
    yellows: row.yellows ?? 0,
    reds: row.reds ?? 0,
  };
}

/** "1 goal", "2 goals". */
export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** "3 apps · 2 goals · 1 assist", the closed accordion row. */
export function tournamentSummary(totals: StatTotals): string {
  return [
    plural(totals.appearances, "app"),
    plural(totals.goals, "goal"),
    plural(totals.assists, "assist"),
  ].join(" · ");
}

// ---------------------------------------------------------------------------
// Results (normal time, as standings count them; decided 2026-12-07)
// ---------------------------------------------------------------------------

export type Result = "W" | "D" | "L";

export const RESULT_NAMES: Record<Result, string> = { W: "Win", D: "Draw", L: "Loss" };

export function resultOf(goalsFor: number, goalsAgainst: number): Result {
  if (goalsFor > goalsAgainst) return "W";
  if (goalsFor < goalsAgainst) return "L";
  return "D";
}

/** "Won 4–3 on penalties" / "Lost 3–4 on penalties" from one side's view; null without a shootout. */
export function shootoutNote(ownPens: number | null, otherPens: number | null): string | null {
  if (ownPens === null || otherPens === null) return null;
  return `${ownPens > otherPens ? "Won" : "Lost"} ${ownPens}–${otherPens} on penalties`;
}

/** The FormGuide's accessible name. */
export function formLabel(results: readonly Result[]): string {
  return `Form, latest first: ${results.map((r) => RESULT_NAMES[r]).join(", ")}`;
}

export type RecordTotals = { played: number; won: number; drawn: number; lost: number };

export function recordOf(results: readonly Result[]): RecordTotals {
  return {
    played: results.length,
    won: results.filter((r) => r === "W").length,
    drawn: results.filter((r) => r === "D").length,
    lost: results.filter((r) => r === "L").length,
  };
}

// ---------------------------------------------------------------------------
// What he did in one match (prd.md P4)
// ---------------------------------------------------------------------------

export type MatchContribution = {
  isStarter: boolean;
  goals: number;
  assists: number;
  ownGoals: number;
  yellows: number;
  reds: number;
  saves: number;
  cleanSheet: boolean;
  motm: boolean;
  bestDefender: boolean;
};

export type ContributionKind =
  | "goals"
  | "assists"
  | "ownGoals"
  | "yellows"
  | "reds"
  | "cleanSheet"
  | "saves"
  | "motm"
  | "bestDefender"
  | "appeared";

export type ContributionItem = { kind: ContributionKind; label: string };

/** The chips of a recent-match row, in a fixed order; "Started" / "Came on" when nothing else. */
export function contributionItems(c: MatchContribution): ContributionItem[] {
  const items: ContributionItem[] = [];
  if (c.goals > 0) items.push({ kind: "goals", label: plural(c.goals, "goal") });
  if (c.assists > 0) items.push({ kind: "assists", label: plural(c.assists, "assist") });
  if (c.ownGoals > 0) {
    items.push({
      kind: "ownGoals",
      label: c.ownGoals === 1 ? "Own goal" : `${c.ownGoals} own goals`,
    });
  }
  if (c.cleanSheet) items.push({ kind: "cleanSheet", label: "Clean sheet" });
  if (c.saves > 0) items.push({ kind: "saves", label: plural(c.saves, "save") });
  if (c.motm) items.push({ kind: "motm", label: "Man of the Match" });
  if (c.bestDefender) items.push({ kind: "bestDefender", label: "Best Defender" });
  if (c.yellows > 0) {
    items.push({
      kind: "yellows",
      label: c.yellows === 1 ? "Yellow card" : `${c.yellows} yellow cards`,
    });
  }
  if (c.reds > 0)
    items.push({ kind: "reds", label: c.reds === 1 ? "Red card" : `${c.reds} red cards` });
  if (items.length === 0) {
    items.push({ kind: "appeared", label: c.isStarter ? "Started" : "Came on" });
  }
  return items;
}
