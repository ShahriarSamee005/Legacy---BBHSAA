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
