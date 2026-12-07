import { z } from "zod";

import { SLUG_MAX, SLUG_PATTERN } from "@/lib/utilities/slug";
import { currentYear } from "@/lib/validations/profile";

// Tournament builder input rules (schema.md 4.3, 4.4; appflow.md 7; step 3.3). The database checks
// the same rules and has the final word; these give instant field errors in the builder and are
// checked again in the server actions. Form fields hold text, so every schema reads strings.

export const TOURNAMENT_STATUSES = ["draft", "upcoming", "live", "completed"] as const;
export type TournamentStatus = (typeof TOURNAMENT_STATUSES)[number];

export const STAGE_TYPES = ["league", "knockout"] as const;
export type StageType = (typeof STAGE_TYPES)[number];

export const MATCH_SIDES = ["home", "away"] as const;
export type MatchSide = (typeof MATCH_SIDES)[number];

export const FIRST_SEASON = 1990;
export const LAST_SEASON = 2100;

/**
 * Output sizes made in the browser and enforced by Sharp (schema.md 8; decided 2026-12-07): the
 * logo is a 512 px square like a team logo, the banner a 16:9 crop at 1600×900.
 */
export const TOURNAMENT_IMAGE_SIZES = {
  logo: { width: 512, height: 512 },
  banner: { width: 1600, height: 900 },
} as const;
export type TournamentImageKind = keyof typeof TOURNAMENT_IMAGE_SIZES;

/** Builder steps in order (design.md 11.4). After publishing, "publish" is shown as Status. */
export const BUILDER_STEPS = [
  "details",
  "settings",
  "teams",
  "stages",
  "fixtures",
  "publish",
] as const;
export type BuilderStep = (typeof BUILDER_STEPS)[number];

export const STEP_LABELS: Record<BuilderStep, string> = {
  details: "Details",
  settings: "Settings",
  teams: "Teams",
  stages: "Stages",
  fixtures: "Fixtures",
  publish: "Publish",
};

export function stepHref(tournamentId: string, step: BuilderStep) {
  return `/admin/tournaments/${tournamentId}?step=${step}`;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Empty → null; otherwise trimmed text of at most `max` characters. */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .transform((value) => (value === "" ? null : value));

const optionalDate = (label: string) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      if (!DATE.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
        ctx.addIssue({ code: "custom", message: `${label} must be a date.` });
        return z.NEVER;
      }
      return value;
    });

/** A whole number in [min, max], from a text field. */
const wholeNumber = (min: number, max: number, message: string) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      const number = Number(value);
      if (!/^\d+$/.test(value) || number < min || number > max) {
        ctx.addIssue({ code: "custom", message });
        return z.NEVER;
      }
      return number;
    });

/** Empty → null; otherwise a whole number of at least 1. */
const optionalOrder = (label: string) =>
  z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const number = Number(value);
      if (!/^\d+$/.test(value) || number < 1 || number > 999) {
        ctx.addIssue({ code: "custom", message: `${label} must be a whole number from 1.` });
        return z.NEVER;
      }
      return number;
    });

const optionalId = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (!z.guid().safeParse(value).success) {
      ctx.addIssue({ code: "custom", message: "Pick from the list." });
      return z.NEVER;
    }
    return value;
  });

// ------------------------------------------------------------------------------------ details

export const TOURNAMENT_NAME_MIN = 2;
export const TOURNAMENT_NAME_MAX = 80;

const tournamentName = z
  .string()
  .trim()
  .min(
    TOURNAMENT_NAME_MIN,
    `Name must be ${TOURNAMENT_NAME_MIN}–${TOURNAMENT_NAME_MAX} characters.`,
  )
  .max(
    TOURNAMENT_NAME_MAX,
    `Name must be ${TOURNAMENT_NAME_MIN}–${TOURNAMENT_NAME_MAX} characters.`,
  );

const seasonYear = wholeNumber(
  FIRST_SEASON,
  LAST_SEASON,
  `Season must be a year between ${FIRST_SEASON} and ${LAST_SEASON}.`,
);

/** Empty → null (the server suggests one); otherwise lower-case letters, digits and hyphens. */
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .transform((value, ctx) => {
    if (value === "") return null;
    if (value.length < 2 || value.length > SLUG_MAX || !SLUG_PATTERN.test(value)) {
      ctx.addIssue({
        code: "custom",
        message: "Use 2–80 lower-case letters, digits and single hyphens, like alumni-cup-2026.",
      });
      return z.NEVER;
    }
    return value;
  });

/** Create sheet and the Details step (appflow.md 7 step 1). Logo and banner travel as files. */
export const tournamentDetailsSchema = z
  .object({
    name: tournamentName,
    seasonYear,
    slug,
    startDate: optionalDate("Start date"),
    endDate: optionalDate("End date"),
  })
  .superRefine((value, ctx) => {
    if (value.startDate && value.endDate && value.endDate < value.startDate) {
      ctx.addIssue({
        code: "custom",
        path: ["endDate"],
        message: "The end date can't be before the start date.",
      });
    }
  });

export type TournamentDetailsValues = {
  name: string;
  seasonYear: string;
  slug: string;
  startDate: string;
  endDate: string;
};
export type TournamentDetailsInput = z.output<typeof tournamentDetailsSchema>;

export function emptyDetails(now: Date = new Date()): TournamentDetailsValues {
  return { name: "", seasonYear: String(currentYear(now)), slug: "", startDate: "", endDate: "" };
}

// ------------------------------------------------------------------------------------ settings

/** appflow.md 7 step 2: players on field, squad size, match length, points W/D/L. */
export const tournamentSettingsSchema = z
  .object({
    playersOnField: wholeNumber(1, 11, "Players on the field must be 1–11."),
    squadSize: wholeNumber(1, 30, "Squad size must be 1–30."),
    matchMinutes: wholeNumber(1, 180, "Match length must be 1–180 minutes."),
    pointsWin: wholeNumber(0, 99, "Points must be 0–99."),
    pointsDraw: wholeNumber(0, 99, "Points must be 0–99."),
    pointsLoss: wholeNumber(0, 99, "Points must be 0–99."),
  })
  .superRefine((value, ctx) => {
    if (value.playersOnField > value.squadSize) {
      ctx.addIssue({
        code: "custom",
        path: ["playersOnField"],
        message: "Players on the field can't be more than the squad size.",
      });
    }
  });

export type TournamentSettingsValues = Record<
  "playersOnField" | "squadSize" | "matchMinutes" | "pointsWin" | "pointsDraw" | "pointsLoss",
  string
>;
export type TournamentSettingsInput = z.output<typeof tournamentSettingsSchema>;

/** schema.md 4.3 defaults. */
export const DEFAULT_SETTINGS: TournamentSettingsValues = {
  playersOnField: "6",
  squadSize: "10",
  matchMinutes: "30",
  pointsWin: "3",
  pointsDraw: "1",
  pointsLoss: "0",
};

// ------------------------------------------------------------------------------- stages, groups

export const stageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the stage a name.")
    .max(60, "Stage names are at most 60 characters."),
  type: z.enum(STAGE_TYPES, { message: "Pick league or knockout." }),
});
export type StageInput = z.output<typeof stageSchema>;

export const groupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Give the group a name.")
    .max(40, "Group names are at most 40 characters."),
});

/** "Group A", "Group B", … — the next letter not yet used in the stage. */
export function nextGroupName(existing: string[]): string {
  const used = new Set(existing.map((name) => name.trim().toLowerCase()));
  for (let code = 65; code <= 90; code++) {
    const name = `Group ${String.fromCharCode(code)}`;
    if (!used.has(name.toLowerCase())) return name;
  }
  return `Group ${existing.length + 1}`;
}

// ------------------------------------------------------------------------------------ fixtures

/**
 * Bangladesh keeps one offset all year (no daylight saving), so the app's timezone (schema.md
 * principle 7, Asia/Dhaka) is a fixed UTC+06:00.
 */
const DHAKA_OFFSET = "+06:00";
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;

/** `2026-12-20T15:00` typed as Dhaka time → an ISO instant. */
export function dhakaLocalToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  const time = Date.parse(`${local}:00${DHAKA_OFFSET}`);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

/** An instant → `2026-12-20T15:00` in Dhaka time, for a datetime-local field. */
export function isoToDhakaLocal(iso: string | null): string {
  if (!iso) return "";
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return "";
  return new Date(time + DHAKA_OFFSET_MS).toISOString().slice(0, 16);
}

/** The fixture sheet (appflow.md 7 step 5; schema.md 6 create_match / update_match). */
export const fixtureSchema = z
  .object({
    stageId: z.guid({ message: "Pick a stage." }),
    stageType: z.enum(STAGE_TYPES),
    groupId: optionalId,
    roundLabel: optionalText(60, "Round label"),
    roundNo: optionalOrder("Round number"),
    matchNo: optionalOrder("Match number"),
    homeTeamId: optionalId,
    awayTeamId: optionalId,
    kickoff: z
      .string()
      .trim()
      .transform((value, ctx) => {
        if (value === "") return null;
        const iso = dhakaLocalToIso(value);
        if (!iso) {
          ctx.addIssue({ code: "custom", message: "Kickoff must be a date and time." });
          return z.NEVER;
        }
        return iso;
      }),
    venue: optionalText(120, "Venue"),
    nextMatchId: optionalId,
    nextMatchSide: z
      .string()
      .trim()
      .transform((value, ctx) => {
        if (value === "") return null;
        if (!(MATCH_SIDES as readonly string[]).includes(value)) {
          ctx.addIssue({ code: "custom", message: "Pick home or away." });
          return z.NEVER;
        }
        return value as MatchSide;
      }),
  })
  .superRefine((value, ctx) => {
    if (value.stageType === "league") {
      if (!value.groupId)
        ctx.addIssue({ code: "custom", path: ["groupId"], message: "Pick the group." });
      if (!value.homeTeamId) {
        ctx.addIssue({ code: "custom", path: ["homeTeamId"], message: "Pick the home team." });
      }
      if (!value.awayTeamId) {
        ctx.addIssue({ code: "custom", path: ["awayTeamId"], message: "Pick the away team." });
      }
      if (value.nextMatchId) {
        ctx.addIssue({
          code: "custom",
          path: ["nextMatchId"],
          message: "Only knockout matches send their winner on.",
        });
      }
    } else if (!value.roundNo) {
      ctx.addIssue({
        code: "custom",
        path: ["roundNo"],
        message: "A knockout match needs a round number (1 = first knockout round).",
      });
    }
    if (value.homeTeamId && value.homeTeamId === value.awayTeamId) {
      ctx.addIssue({ code: "custom", path: ["awayTeamId"], message: "A team can't play itself." });
    }
    if (value.nextMatchId && !value.nextMatchSide) {
      ctx.addIssue({ code: "custom", path: ["nextMatchSide"], message: "Pick home or away." });
    }
  });

export type FixtureValues = Record<
  | "stageId"
  | "stageType"
  | "groupId"
  | "roundLabel"
  | "roundNo"
  | "matchNo"
  | "homeTeamId"
  | "awayTeamId"
  | "kickoff"
  | "venue"
  | "nextMatchId"
  | "nextMatchSide",
  string
>;
export type FixtureInput = z.output<typeof fixtureSchema>;

// End-of-tournament awards (prd.md R9 and 10, decided in step 5.3; schema.md 4.4)

export const TOURNAMENT_AWARDS = [
  "best_player",
  "golden_boot",
  "best_goalkeeper",
  "best_defender",
] as const;
export type TournamentAward = (typeof TOURNAMENT_AWARDS)[number];

export const TOURNAMENT_AWARD_LABELS: Record<TournamentAward, string> = {
  best_player: "Best Player",
  golden_boot: "Golden Boot",
  best_goalkeeper: "Best Goalkeeper",
  best_defender: "Best Defender",
};

/** An award's label; a key from before the list ("best_young_player") reads as words. */
export function tournamentAwardLabel(award: string): string {
  if ((TOURNAMENT_AWARDS as readonly string[]).includes(award)) {
    return TOURNAMENT_AWARD_LABELS[award as TournamentAward];
  }
  const words = award.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export const AWARD_NOTE_MAX = 200;

/** One award row: an empty player clears the award; the note is optional. */
// z.guid(): any 8-4-4-4-12 id, since the local seed's ids aren't version 4
export const tournamentAwardSchema = z.object({
  tournamentId: z.guid(),
  award: z.enum(TOURNAMENT_AWARDS),
  personId: z.union([z.guid(), z.literal("").transform(() => null)]),
  note: z
    .string()
    .trim()
    .max(AWARD_NOTE_MAX, `Keep the note under ${AWARD_NOTE_MAX} characters.`)
    .transform((note) => note || null),
});
