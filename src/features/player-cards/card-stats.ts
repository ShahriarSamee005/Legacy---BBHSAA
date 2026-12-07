import type { StatTotals } from "@/features/statistics/stats-format";
import type { Position } from "@/lib/validations/profile";

// The six card stats by position (design.md 8.6 = prd.md 5.2 "Card stats by position").
// Order: left column top → bottom, then right column top → bottom.

export type CardStatKey = "APP" | "GLS" | "AST" | "G+A" | "CS" | "SAV" | "MOM" | "BDF" | "WIN";

export type CardStatValues = readonly [number, number, number, number, number, number];

export const CARD_STATS: Record<
  Position,
  readonly [CardStatKey, CardStatKey, CardStatKey, CardStatKey, CardStatKey, CardStatKey]
> = {
  GK: ["APP", "CS", "SAV", "MOM", "WIN", "BDF"],
  DEF: ["APP", "CS", "BDF", "GLS", "WIN", "MOM"],
  MID: ["APP", "AST", "GLS", "G+A", "MOM", "WIN"],
  FWD: ["APP", "GLS", "AST", "G+A", "MOM", "WIN"],
};

/** Full names, for the screen-reader list of stats (design.md 12). */
export const CARD_STAT_NAMES: Record<CardStatKey, string> = {
  APP: "Appearances",
  GLS: "Goals",
  AST: "Assists",
  "G+A": "Goals and assists",
  CS: "Clean sheets",
  SAV: "Saves",
  MOM: "Man of the Match",
  BDF: "Best Defender of the Match",
  WIN: "Wins",
};

/** Phase 1 placeholder (design.md 8.8): a player with no matches has six zeros. */
export const PLACEHOLDER_STATS: CardStatValues = [0, 0, 0, 0, 0, 0];

export type CardStat = { key: CardStatKey; name: string; value: number };

/** The six stats to draw, in card order. `null` values give the placeholder. */
export function cardStats(position: Position, values: CardStatValues | null): CardStat[] {
  const shown = values ?? PLACEHOLDER_STATS;
  return CARD_STATS[position].map((key, i) => ({
    key,
    name: CARD_STAT_NAMES[key],
    value: shown[i],
  }));
}

/** "19" for 2019, "05" for 2005, "—" when there's no batch (design.md 8.7, 8.8). */
export function batchLabel(batchYear: number | null): string {
  if (batchYear === null) return "—";
  return String(batchYear % 100).padStart(2, "0");
}

// ---------------------------------------------------------------------------
// Real numbers (step 4.4)
// ---------------------------------------------------------------------------

/** Career totals as the card needs them: the prd.md P2 stats plus wins (v_player_career_stats). */
export type CardCareer = StatTotals & { wins: number };

/** Each card stat from career totals; G+A is goals + assists. */
export function careerValue(key: CardStatKey, career: CardCareer): number {
  switch (key) {
    case "APP":
      return career.appearances;
    case "GLS":
      return career.goals;
    case "AST":
      return career.assists;
    case "G+A":
      return career.goals + career.assists;
    case "CS":
      return career.cleanSheets;
    case "SAV":
      return career.saves;
    case "MOM":
      return career.motm;
    case "BDF":
      return career.bestDefender;
    case "WIN":
      return career.wins;
  }
}

/** The six values in card order for `position`; null (the zeros placeholder) with no career yet. */
export function cardStatValues(
  position: Position,
  career: CardCareer | null,
): CardStatValues | null {
  if (!career) return null;
  const [a, b, c, d, e, f] = CARD_STATS[position].map((key) => careerValue(key, career));
  return [a, b, c, d, e, f];
}

export type BackStatKey =
  "APP" | "STA" | "GLS" | "AST" | "CS" | "SAV" | "MOM" | "BDF" | "YC" | "RC" | "WIN";

/** The back of the card (design.md 8.8): the P2 stats plus wins, as short codes, in two columns. */
export const BACK_STATS: readonly {
  key: BackStatKey;
  name: string;
  value: (c: CardCareer) => number;
}[] = [
  { key: "APP", name: "Appearances", value: (c) => c.appearances },
  { key: "STA", name: "Starts", value: (c) => c.starts },
  { key: "GLS", name: "Goals", value: (c) => c.goals },
  { key: "AST", name: "Assists", value: (c) => c.assists },
  { key: "CS", name: "Clean sheets", value: (c) => c.cleanSheets },
  { key: "SAV", name: "Saves", value: (c) => c.saves },
  { key: "WIN", name: "Wins", value: (c) => c.wins },
  { key: "MOM", name: "Man of the Match", value: (c) => c.motm },
  { key: "BDF", name: "Best Defender of the Match", value: (c) => c.bestDefender },
  { key: "YC", name: "Yellow cards", value: (c) => c.yellows },
  { key: "RC", name: "Red cards", value: (c) => c.reds },
];
