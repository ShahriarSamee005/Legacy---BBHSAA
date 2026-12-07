import type { Position } from "@/lib/validations/profile";

// The rating formula (prd.md 6.4), the app's copy of private.recalc_ratings (schema.md 4.6, 6).
// The database is the source of truth for every stored rating; this copy is for previews (the
// rating settings' sample cards, step 4.6) and must give the same numbers.

/** rating_config.weights (schema.md 4.6). */
export type RatingWeights = {
  start: number;
  sub: number;
  goal: Record<Position, number>;
  assist: number;
  clean_sheet: number;
  /** +1 point for every this many saves **in one match**, rounded down. */
  saves_per_point: number;
  motm: number;
  best_defender: number;
  yellow: number;
  red: number;
  own_goal: number;
  base: number;
  scale: number;
  confidence_k: number;
  /** Fewer appearances than this → no rating ("NEW"). */
  min_apps: number;
  floor: number;
  cap: number;
};

/** The starting formula, as seeded in rating_config. */
export const DEFAULT_RATING_WEIGHTS: RatingWeights = {
  start: 2,
  sub: 1,
  goal: { GK: 6, DEF: 6, MID: 5, FWD: 4 },
  assist: 3,
  clean_sheet: 4,
  saves_per_point: 2,
  motm: 3,
  best_defender: 3,
  yellow: -1,
  red: -3,
  own_goal: -2,
  base: 50,
  scale: 4,
  confidence_k: 5,
  min_apps: 3,
  floor: 40,
  cap: 99,
};

/** One appearance, as in v_player_match_stats. */
export type MatchLine = {
  /** The player's position for that match. */
  position: Position;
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

/** Points for one match where the player appeared. */
export function matchPoints(line: MatchLine, w: RatingWeights = DEFAULT_RATING_WEIGHTS): number {
  return (
    (line.isStarter ? w.start : w.sub) +
    line.goals * w.goal[line.position] +
    line.assists * w.assist +
    (line.cleanSheet ? w.clean_sheet : 0) +
    Math.floor(line.saves / w.saves_per_point) +
    (line.motm ? w.motm : 0) +
    (line.bestDefender ? w.best_defender : 0) +
    line.yellows * w.yellow +
    line.reds * w.red +
    line.ownGoals * w.own_goal
  );
}

/** Postgres round() on numeric: halves go away from zero (55.5 → 56, −2.5 → −3). */
export function roundHalfAwayFromZero(x: number): number {
  // The epsilon absorbs float error such as 62.49999999999999 for an exact 62.5.
  return Math.sign(x) * Math.floor(Math.abs(x) + 0.5 + 1e-9);
}

/**
 * rating = clamp(round(base + scale × avg × confidence), floor, cap), where
 * avg = total / apps and confidence = apps / (apps + k), so avg × confidence = total / (apps + k).
 * `null` under min_apps: the card shows "NEW".
 */
export function ratingFromTotals(
  appearances: number,
  totalPoints: number,
  w: RatingWeights = DEFAULT_RATING_WEIGHTS,
): number | null {
  if (appearances < w.min_apps || appearances <= 0) return null;
  const raw = w.base + (w.scale * totalPoints) / (appearances + w.confidence_k);
  return Math.min(w.cap, Math.max(w.floor, roundHalfAwayFromZero(raw)));
}

export type RatingResult = { appearances: number; totalPoints: number; rating: number | null };

/** A player's rating from every match he appeared in. */
export function ratePlayer(
  lines: readonly MatchLine[],
  w: RatingWeights = DEFAULT_RATING_WEIGHTS,
): RatingResult {
  const totalPoints = lines.reduce((sum, line) => sum + matchPoints(line, w), 0);
  return {
    appearances: lines.length,
    totalPoints,
    rating: ratingFromTotals(lines.length, totalPoints, w),
  };
}

// ---------------------------------------------------------------------------
// Editing the weights (step 4.6: /admin/settings). The same checks as the database
// (private.check_rating_config, schema.md 4.6), so the form explains a refusal before saving.
// ---------------------------------------------------------------------------

/** Every weight as one flat field id, in the form's order. */
export const WEIGHT_FIELDS = [
  "start",
  "sub",
  "goal.GK",
  "goal.DEF",
  "goal.MID",
  "goal.FWD",
  "assist",
  "clean_sheet",
  "saves_per_point",
  "motm",
  "best_defender",
  "yellow",
  "red",
  "own_goal",
  "base",
  "scale",
  "confidence_k",
  "min_apps",
  "floor",
  "cap",
] as const;

export type WeightField = (typeof WEIGHT_FIELDS)[number];

export type WeightErrors = Partial<Record<WeightField, string>>;

/** A weight's value by field id. */
export function weightValue(w: RatingWeights, field: WeightField): number {
  if (field.startsWith("goal.")) return w.goal[field.slice(5) as Position];
  return w[field as Exclude<WeightField, `goal.${string}`>];
}

/** The weights as form text, one string per field. */
export function weightsToFields(w: RatingWeights): Record<WeightField, string> {
  return Object.fromEntries(
    WEIGHT_FIELDS.map((field) => [field, String(weightValue(w, field))]),
  ) as Record<WeightField, string>;
}

/**
 * Form text (or any loose object, e.g. a server action's input) → weights, or the reasons it
 * would be refused: every field a number; saves per point and minimum appearances whole numbers
 * of at least 1; confidence k at least 0; floor not above cap.
 */
export function parseWeightFields(
  fields: Partial<Record<WeightField, unknown>>,
): { ok: true; weights: RatingWeights } | { ok: false; errors: WeightErrors } {
  const errors: WeightErrors = {};
  const values = {} as Record<WeightField, number>;
  for (const field of WEIGHT_FIELDS) {
    const raw = fields[field];
    const text = typeof raw === "number" ? String(raw) : typeof raw === "string" ? raw.trim() : "";
    const value = Number(text);
    if (text === "" || !Number.isFinite(value)) errors[field] = "Enter a number.";
    else values[field] = value;
  }
  for (const field of ["saves_per_point", "min_apps"] as const) {
    if (errors[field] === undefined && (!Number.isInteger(values[field]) || values[field] < 1)) {
      errors[field] = "A whole number, 1 or more.";
    }
  }
  if (errors.confidence_k === undefined && values.confidence_k < 0) {
    errors.confidence_k = "0 or more.";
  }
  if (errors.floor === undefined && errors.cap === undefined && values.floor > values.cap) {
    errors.floor = "The floor can't be above the cap.";
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    weights: {
      start: values.start,
      sub: values.sub,
      goal: {
        GK: values["goal.GK"],
        DEF: values["goal.DEF"],
        MID: values["goal.MID"],
        FWD: values["goal.FWD"],
      },
      assist: values.assist,
      clean_sheet: values.clean_sheet,
      saves_per_point: values.saves_per_point,
      motm: values.motm,
      best_defender: values.best_defender,
      yellow: values.yellow,
      red: values.red,
      own_goal: values.own_goal,
      base: values.base,
      scale: values.scale,
      confidence_k: values.confidence_k,
      min_apps: values.min_apps,
      floor: values.floor,
      cap: values.cap,
    },
  };
}

/** rating_config.weights as stored (jsonb) → weights; null when it isn't a complete set. */
export function weightsFromJson(json: unknown): RatingWeights | null {
  if (typeof json !== "object" || json === null) return null;
  const record = json as Record<string, unknown>;
  const goal = (
    typeof record.goal === "object" && record.goal !== null ? record.goal : {}
  ) as Record<string, unknown>;
  const fields = Object.fromEntries(
    WEIGHT_FIELDS.map((field) => [
      field,
      field.startsWith("goal.") ? goal[field.slice(5)] : record[field],
    ]),
  );
  const parsed = parseWeightFields(fields);
  return parsed.ok ? parsed.weights : null;
}
