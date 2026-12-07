import { describe, expect, it } from "vitest";

import {
  contributionItems,
  formLabel,
  type MatchContribution,
  plural,
  recordOf,
  resultOf,
  shootoutNote,
  STAT_KEYS,
  toStatTotals,
  tournamentSummary,
} from "./stats-format";

const quiet: MatchContribution = {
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
};

describe("career stats (prd.md P2)", () => {
  it("lists the P2 stats in its order", () => {
    expect(STAT_KEYS).toEqual([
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
    ]);
  });

  it("reads a view row, treating missing numbers as 0", () => {
    expect(
      toStatTotals({
        appearances: 3,
        starts: 2,
        goals: 1,
        assists: null,
        clean_sheets: 1,
        saves: 4,
        motm: 0,
        best_defender: 1,
        yellows: null,
        reds: 0,
      }),
    ).toEqual({
      appearances: 3,
      starts: 2,
      goals: 1,
      assists: 0,
      cleanSheets: 1,
      saves: 4,
      motm: 0,
      bestDefender: 1,
      yellows: 0,
      reds: 0,
    });
  });

  it("summarises a tournament in one line", () => {
    const totals = { ...toStatTotals({} as never), appearances: 1, goals: 2, assists: 1 };
    expect(tournamentSummary(totals)).toBe("1 app · 2 goals · 1 assist");
    expect(plural(0, "save")).toBe("0 saves");
  });
});

describe("results (normal time)", () => {
  it("gives W, D or L from the score", () => {
    expect(resultOf(2, 1)).toBe("W");
    expect(resultOf(0, 0)).toBe("D");
    expect(resultOf(1, 3)).toBe("L");
  });

  it("adds a shootout note for either side, and nothing without one", () => {
    expect(shootoutNote(4, 3)).toBe("Won 4–3 on penalties");
    expect(shootoutNote(3, 4)).toBe("Lost 3–4 on penalties");
    expect(shootoutNote(null, null)).toBeNull();
  });

  it("names the form, latest first", () => {
    expect(formLabel(["W", "D", "L"])).toBe("Form, latest first: Win, Draw, Loss");
  });

  it("counts a record", () => {
    expect(recordOf(["W", "W", "D", "L", "W"])).toEqual({ played: 5, won: 3, drawn: 1, lost: 1 });
    expect(recordOf([])).toEqual({ played: 0, won: 0, drawn: 0, lost: 0 });
  });
});

describe("contributionItems (prd.md P4: what he did)", () => {
  it("says Started or Came on when nothing else happened", () => {
    expect(contributionItems(quiet)).toEqual([{ kind: "appeared", label: "Started" }]);
    expect(contributionItems({ ...quiet, isStarter: false })).toEqual([
      { kind: "appeared", label: "Came on" },
    ]);
  });

  it("lists everything he did, in a fixed order", () => {
    expect(
      contributionItems({
        ...quiet,
        goals: 2,
        assists: 1,
        ownGoals: 1,
        yellows: 1,
        reds: 1,
        saves: 3,
        cleanSheet: true,
        motm: true,
        bestDefender: true,
      }).map((item) => item.label),
    ).toEqual([
      "2 goals",
      "1 assist",
      "Own goal",
      "Clean sheet",
      "3 saves",
      "Man of the Match",
      "Best Defender",
      "Yellow card",
      "Red card",
    ]);
  });

  it("counts repeated own goals and cards", () => {
    expect(
      contributionItems({ ...quiet, ownGoals: 2, yellows: 2, reds: 2 }).map((item) => item.label),
    ).toEqual(["2 own goals", "2 yellow cards", "2 red cards"]);
  });
});
