import { describe, expect, it } from "vitest";

import {
  DEFAULT_RATING_WEIGHTS,
  type MatchLine,
  matchPoints,
  parseWeightFields,
  ratePlayer,
  ratingFromTotals,
  roundHalfAwayFromZero,
  weightsFromJson,
  weightsToFields,
} from "./rating";

/** A starter who did nothing else: 2 points. */
function line(overrides: Partial<MatchLine> = {}): MatchLine {
  return {
    position: "MID",
    isStarter: true,
    goals: 0,
    assists: 0,
    ownGoals: 0,
    yellows: 0,
    reds: 0,
    saves: 0,
    cleanSheet: false,
    motm: false,
    bestDefender: false,
    ...overrides,
  };
}

describe("matchPoints (prd.md 6.4 points per match)", () => {
  it("gives +2 for a start and +1 for a sub appearance", () => {
    expect(matchPoints(line())).toBe(2);
    expect(matchPoints(line({ isStarter: false }))).toBe(1);
  });

  it("scores goals by the position for that match: GK/DEF +6, MID +5, FWD +4", () => {
    expect(matchPoints(line({ position: "GK", goals: 1 }))).toBe(2 + 6);
    expect(matchPoints(line({ position: "DEF", goals: 1 }))).toBe(2 + 6);
    expect(matchPoints(line({ position: "MID", goals: 1 }))).toBe(2 + 5);
    expect(matchPoints(line({ position: "FWD", goals: 2 }))).toBe(2 + 8);
  });

  it("gives +3 per assist and +4 for a clean sheet", () => {
    expect(matchPoints(line({ assists: 2 }))).toBe(2 + 6);
    expect(matchPoints(line({ cleanSheet: true }))).toBe(2 + 4);
  });

  it("gives +1 per 2 saves in the match, rounded down", () => {
    expect(matchPoints(line({ saves: 1 }))).toBe(2);
    expect(matchPoints(line({ saves: 2 }))).toBe(3);
    expect(matchPoints(line({ saves: 3 }))).toBe(3);
    expect(matchPoints(line({ saves: 5 }))).toBe(4);
  });

  it("doesn't carry saves over between matches", () => {
    const oneSaveEach = [line({ saves: 1 }), line({ saves: 1 })];
    expect(ratePlayer(oneSaveEach).totalPoints).toBe(4);
  });

  it("gives +3 for Man of the Match and +3 for Best Defender", () => {
    expect(matchPoints(line({ motm: true }))).toBe(5);
    expect(matchPoints(line({ bestDefender: true }))).toBe(5);
  });

  it("takes 1 for a yellow card, 3 for a red card and 2 for an own goal", () => {
    expect(matchPoints(line({ yellows: 1 }))).toBe(1);
    expect(matchPoints(line({ reds: 1 }))).toBe(-1);
    expect(matchPoints(line({ ownGoals: 1 }))).toBe(0);
  });
});

describe("ratingFromTotals (prd.md 6.4 rating)", () => {
  it("shows NEW (null) under 3 appearances, and for no appearance", () => {
    expect(ratingFromTotals(0, 0)).toBeNull();
    expect(ratingFromTotals(2, 200)).toBeNull();
    expect(ratingFromTotals(3, 0)).toBe(50);
  });

  it("damps a short great run with confidence = apps / (apps + 5)", () => {
    // 3 matches at 13 points: avg 13 × confidence 3/8 → 50 + 4 × 4.875 = 69.5 → 70, not 99.
    expect(ratingFromTotals(3, 39)).toBe(70);
  });

  it("rounds halves away from zero, like Postgres round() on numeric", () => {
    expect(ratingFromTotals(3, 11)).toBe(56); // 55.5
    expect(ratingFromTotals(3, 25)).toBe(63); // 62.5
    expect(ratingFromTotals(5, 19)).toBe(58); // 57.6
    expect(roundHalfAwayFromZero(-2.5)).toBe(-3);
    expect(roundHalfAwayFromZero(2.4999)).toBe(2);
  });

  it("stays between the floor (40) and the cap (99)", () => {
    expect(ratingFromTotals(3, -100)).toBe(40);
    expect(ratingFromTotals(3, 1000)).toBe(99);
  });

  it("matches the prd.md 6.4 long-run examples", () => {
    // A forward with a goal per match: 6 points a match → about 74.
    expect(ratingFromTotals(1000, 6 * 1000)).toBe(74);
    // A defender with clean sheets in half his matches: 4 points a match → about 66.
    expect(ratingFromTotals(1000, 4 * 1000)).toBe(66);
  });

  it("uses the weights it's given", () => {
    const w = { ...DEFAULT_RATING_WEIGHTS, base: 60, min_apps: 1 };
    expect(ratingFromTotals(1, 0, w)).toBe(60);
  });
});

describe("ratePlayer: the pgTAP 053 hand sheet", () => {
  const hk = [
    line({ position: "GK", cleanSheet: true, saves: 5 }),
    line({ position: "GK", ownGoals: 1, saves: 1 }),
    line({ position: "GK", saves: 3 }),
  ];
  const hf = [
    line({ position: "FWD", goals: 2, motm: true }),
    line({ position: "FWD", goals: 1, motm: true }),
    line({ position: "FWD" }),
  ];
  const hm = [line({ isStarter: false, assists: 1 }), line({ isStarter: false })];
  const ad = [
    line({ position: "DEF", yellows: 1, bestDefender: true }),
    line({ position: "DEF", reds: 1, cleanSheet: true, bestDefender: true }),
    line({ position: "DEF", goals: 1, cleanSheet: true, motm: true }),
  ];
  const am = [line(), line(), line({ assists: 1, bestDefender: true })];

  it("gives the same totals and ratings as the database", () => {
    expect(ratePlayer(hk)).toEqual({ appearances: 3, totalPoints: 11, rating: 56 });
    expect(ratePlayer(hf)).toEqual({ appearances: 3, totalPoints: 24, rating: 62 });
    expect(ratePlayer(hm)).toEqual({ appearances: 2, totalPoints: 5, rating: null });
    expect(ratePlayer(ad)).toEqual({ appearances: 3, totalPoints: 25, rating: 63 });
    expect(ratePlayer(am)).toEqual({ appearances: 3, totalPoints: 12, rating: 56 });
  });
});

describe("editing the weights (step 4.6)", () => {
  it("round-trips the starting weights through the form", () => {
    const parsed = parseWeightFields(weightsToFields(DEFAULT_RATING_WEIGHTS));
    expect(parsed).toEqual({ ok: true, weights: DEFAULT_RATING_WEIGHTS });
  });

  it("reads the stored jsonb, and refuses an incomplete set", () => {
    expect(weightsFromJson(JSON.parse(JSON.stringify(DEFAULT_RATING_WEIGHTS)))).toEqual(
      DEFAULT_RATING_WEIGHTS,
    );
    const missing: Partial<typeof DEFAULT_RATING_WEIGHTS> = { ...DEFAULT_RATING_WEIGHTS };
    delete missing.red;
    expect(weightsFromJson(missing)).toBeNull();
    expect(weightsFromJson(null)).toBeNull();
  });

  it("gives the same reasons as the database check", () => {
    const fields = weightsToFields(DEFAULT_RATING_WEIGHTS);
    const result = parseWeightFields({
      ...fields,
      "goal.MID": "five",
      saves_per_point: "0",
      min_apps: "2.5",
      confidence_k: "-1",
      floor: "100",
      start: "",
    });
    expect(result).toEqual({
      ok: false,
      errors: {
        start: "Enter a number.",
        "goal.MID": "Enter a number.",
        saves_per_point: "A whole number, 1 or more.",
        min_apps: "A whole number, 1 or more.",
        confidence_k: "0 or more.",
        floor: "The floor can't be above the cap.",
      },
    });
  });

  it("accepts negative card weights and decimals where allowed", () => {
    const fields = weightsToFields(DEFAULT_RATING_WEIGHTS);
    const result = parseWeightFields({ ...fields, yellow: "-1.5", scale: "3.5" });
    expect(result.ok && result.weights.yellow).toBe(-1.5);
    expect(result.ok && result.weights.scale).toBe(3.5);
  });
});
