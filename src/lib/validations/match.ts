import { z } from "zod";

import type { Position } from "@/lib/validations/profile";
import { JERSEY_MAX, JERSEY_MIN } from "@/lib/validations/squad";

// Match console input rules (schema.md 6 save_team_sheet, record_event, finish_match; appflow.md
// 8b–8d; step 3.4). The database checks the same rules and has the final word.

export const EVENT_TYPES = ["goal", "own_goal", "yellow_card", "red_card"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const EVENT_LABELS: Record<EventType, string> = {
  goal: "Goal",
  own_goal: "Own goal",
  yellow_card: "Yellow card",
  red_card: "Red card",
};

// ------------------------------------------------------------------------------- team sheets

/** A typed jersey number, or null when it isn't one (0–99, digits only). */
export function parseJersey(text: string): number | null {
  const value = text.trim();
  if (!/^\d{1,2}$/.test(value)) return null;
  const number = Number(value);
  return number >= JERSEY_MIN && number <= JERSEY_MAX ? number : null;
}

/** "1, 4 5;7" → [1, 4, 5, 7] and the bits that weren't numbers. */
export function parseJerseyList(text: string): { numbers: number[]; invalid: string[] } {
  const numbers: number[] = [];
  const invalid: string[] = [];
  for (const token of text.split(/[\s,;]+/).filter(Boolean)) {
    const number = parseJersey(token);
    if (number === null) invalid.push(token);
    else numbers.push(number);
  }
  return { numbers, invalid };
}

export type SquadPlayer = {
  personId: string;
  fullName: string;
  jerseyNumber: number | null;
  position: Position;
  photoUrl: string | null;
};

export type SheetLine =
  | { number: number; status: "matched"; player: SquadPlayer }
  | { number: number; status: "unknown" }
  | { number: number; status: "duplicate" };

/**
 * The chips of a JerseySheetInput (design.md 10.7): each typed number matched to the current
 * squad (green), unknown (amber, quick add) or typed twice (red; only the first one counts).
 */
export function sheetLines(numbers: number[], squad: SquadPlayer[]): SheetLine[] {
  const byNumber = new Map(
    squad.filter((p) => p.jerseyNumber !== null).map((p) => [p.jerseyNumber!, p] as const),
  );
  const seen = new Set<number>();
  return numbers.map((number) => {
    if (seen.has(number)) return { number, status: "duplicate" };
    seen.add(number);
    const player = byNumber.get(number);
    return player ? { number, status: "matched", player } : { number, status: "unknown" };
  });
}

/** Ready to save: 1–squad size lines, every one matched. */
export function sheetProblem(lines: SheetLine[], squadSize: number): string | null {
  if (lines.length === 0) return "Type at least one jersey number.";
  if (lines.some((line) => line.status === "duplicate")) return "A number is on the sheet twice.";
  if (lines.some((line) => line.status === "unknown")) {
    return "Some numbers aren't in the squad. Quick add them or remove them.";
  }
  if (lines.length > squadSize) return `A team sheet has at most ${squadSize} players.`;
  return null;
}

// ---------------------------------------------------------------------------------- timeline

/**
 * The console timeline's order: latest minute first, so it reads like the match. Events with the
 * same minute, or with none (listed last), keep the order they were entered in, newest first.
 * Undo still removes the event entered last, whatever its minute.
 */
export function timelineOrder<T extends { minute: number | null; createdAt: string }>(
  events: T[],
): T[] {
  return [...events].sort(
    (a, b) =>
      (b.minute ?? -1) - (a.minute ?? -1) || Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
}

// --------------------------------------------------------------------------------- full time

export const SAVES_MAX = 99;

/** A saves field: empty → 0; otherwise a whole number 0–99, or null when invalid. */
export function parseSaves(text: string): number | null {
  const value = text.trim();
  if (value === "") return 0;
  if (!/^\d{1,2}$/.test(value)) return null;
  return Number(value);
}

/** Penalties: a whole number 0–99, or null when empty or invalid. */
export function parsePens(text: string): number | null {
  const value = text.trim();
  return /^\d{1,2}$/.test(value) ? Number(value) : null;
}

export type FullTimeState = {
  /** "The score matches the paper" (appflow.md 8d step 1). */
  scoreConfirmed: boolean;
  /** Only for a knockout match that ended level. */
  needsPens: boolean;
  homePens: string;
  awayPens: string;
  /** Goalkeepers' saves, by person id, as typed. */
  saves: Record<string, string>;
  /** Subs ticked off as "didn't come on". */
  notAppeared: string[];
  cleanSheetOverrides: { person_id: string; value: boolean }[];
  motm: string | null;
  bestDefender: string | null;
};

/** What still stops Confirm full time (design.md 10.7 FullTimeChecklist), or an empty list. */
export function fullTimeProblems(state: FullTimeState): string[] {
  const problems: string[] = [];
  if (!state.scoreConfirmed) problems.push("Check the score against the paper sheet.");
  if (state.needsPens) {
    const home = parsePens(state.homePens);
    const away = parsePens(state.awayPens);
    if (home === null || away === null) problems.push("Enter the penalty shootout score.");
    else if (home === away) problems.push("A shootout has a winner: the scores can't be level.");
  }
  if (Object.values(state.saves).some((value) => parseSaves(value) === null)) {
    problems.push("Saves must be whole numbers.");
  }
  if (!state.motm) problems.push("Pick the Man of the Match.");
  if (!state.bestDefender) problems.push("Pick the Best Defender.");
  return problems;
}

/** The finish_match payload (schema.md 6). Call only when fullTimeProblems is empty. */
export function finishPayload(state: FullTimeState) {
  return {
    not_appeared: state.notAppeared,
    saves: Object.entries(state.saves)
      .map(([person_id, value]) => ({ person_id, saves: parseSaves(value) ?? 0 }))
      .filter((entry) => entry.saves > 0),
    clean_sheet_overrides: state.cleanSheetOverrides,
    motm: state.motm,
    best_defender: state.bestDefender,
    home_pens: state.needsPens ? parsePens(state.homePens) : null,
    away_pens: state.needsPens ? parsePens(state.awayPens) : null,
  };
}

export type FinishPayload = ReturnType<typeof finishPayload>;

/** Checks a payload that came back to the server (it's sent as JSON from the browser). */
export const finishPayloadSchema = z.object({
  not_appeared: z.array(z.guid()).max(60),
  saves: z
    .array(z.object({ person_id: z.guid(), saves: z.number().int().min(0).max(SAVES_MAX) }))
    .max(60),
  clean_sheet_overrides: z.array(z.object({ person_id: z.guid(), value: z.boolean() })).max(60),
  motm: z.guid().nullable(),
  best_defender: z.guid().nullable(),
  home_pens: z.number().int().min(0).max(99).nullable(),
  away_pens: z.number().int().min(0).max(99).nullable(),
});
