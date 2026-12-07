import { describe, expect, it } from "vitest";

import {
  cleanSheetFor,
  cleanSheetOverrides,
  conceded,
  earnsCleanSheet,
  type CleanSheetPlayer,
} from "./clean-sheets";

const HOME = "home-team";
const AWAY = "away-team";

const player = (overrides: Partial<CleanSheetPlayer> = {}): CleanSheetPlayer => ({
  personId: "p1",
  teamId: HOME,
  isStarter: true,
  appeared: true,
  position: "GK",
  ...overrides,
});

describe("conceded", () => {
  const match = { homeTeamId: HOME, awayTeamId: AWAY, homeScore: 2, awayScore: 0 };
  it("is the other side's score", () => {
    expect(conceded(match, HOME)).toBe(0);
    expect(conceded(match, AWAY)).toBe(2);
  });
});

describe("earnsCleanSheet (prd.md 6.3)", () => {
  it("a starting GK or DEF whose team conceded nothing", () => {
    expect(earnsCleanSheet(player({ position: "GK" }), 0)).toBe(true);
    expect(earnsCleanSheet(player({ position: "DEF" }), 0)).toBe(true);
  });

  it.each([
    ["conceded a goal", player(), 1],
    ["a sub", player({ isStarter: false }), 0],
    ["a midfielder", player({ position: "MID" }), 0],
    ["a forward", player({ position: "FWD" }), 0],
    ["didn't play", player({ isStarter: false, appeared: false }), 0],
  ])("not when %s", (_, who, goals) => {
    expect(earnsCleanSheet(who, goals)).toBe(false);
  });
});

describe("cleanSheetFor", () => {
  it("follows an override either way", () => {
    expect(cleanSheetFor(player(), 0, false)).toBe(false);
    expect(cleanSheetFor(player({ position: "MID" }), 0, true)).toBe(true);
  });

  it("uses the rule without one", () => {
    expect(cleanSheetFor(player(), 0, null)).toBe(true);
    expect(cleanSheetFor(player(), 3, undefined)).toBe(false);
  });

  it("never gives one to a player who didn't appear", () => {
    expect(cleanSheetFor(player({ isStarter: false, appeared: false }), 0, true)).toBe(false);
  });
});

describe("cleanSheetOverrides", () => {
  const gk = player({ personId: "gk" });
  const def = player({ personId: "def", position: "DEF" });
  const mid = player({ personId: "mid", position: "MID" });
  const sub = player({ personId: "sub", position: "DEF", isStarter: false });
  const benched = player({ personId: "benched", isStarter: false, appeared: false });
  const players = [gk, def, mid, sub, benched];

  it("keeps only choices that differ from the rule", () => {
    expect(
      cleanSheetOverrides(players, () => 0, {
        gk: true, // same as the rule: dropped
        def: false, // injured in minute 2: removed
        sub: true, // came on in minute 1: added
        benched: true, // didn't play: ignored
      }),
    ).toEqual([
      { person_id: "def", value: false },
      { person_id: "sub", value: true },
    ]);
  });

  it("is empty when nothing was changed", () => {
    expect(cleanSheetOverrides(players, () => 1, {})).toEqual([]);
  });
});
