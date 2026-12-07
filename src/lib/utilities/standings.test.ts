import { describe, expect, it } from "vitest";

import { tiebreakerRules, tiebreakerSentence } from "./standings";

describe("tiebreakerRules", () => {
  it("keeps the known keys in order, once each", () => {
    expect(tiebreakerRules(["goal_diff", "points", "magic", "goal_diff", "head_to_head"])).toEqual([
      "goal_diff",
      "points",
      "head_to_head",
    ]);
  });

  it("returns nothing for anything but an array", () => {
    expect(tiebreakerRules(null)).toEqual([]);
    expect(tiebreakerRules({ points: 1 })).toEqual([]);
    expect(tiebreakerRules([1, true, null])).toEqual([]);
  });
});

describe("tiebreakerSentence", () => {
  it("explains the default order (prd.md R6)", () => {
    expect(tiebreakerSentence(["points", "goal_diff", "goals_for", "head_to_head"])).toBe(
      "Ranked by points, goal difference, goals scored, then head-to-head. Teams level on all of these share a place.",
    );
  });

  it("handles two rules and one rule", () => {
    expect(tiebreakerSentence(["points", "head_to_head"])).toBe(
      "Ranked by points, then head-to-head. Teams level on all of these share a place.",
    );
    expect(tiebreakerSentence(["points"])).toBe(
      "Ranked by points. Teams level on points share a place.",
    );
  });

  it("says teams share their place when no known rule is set", () => {
    expect(tiebreakerSentence([])).toBe("Teams share their place and are listed by name.");
    expect(tiebreakerSentence(["unknown"])).toBe("Teams share their place and are listed by name.");
  });
});
