import { describe, expect, it } from "vitest";

import {
  finishPayload,
  finishPayloadSchema,
  fullTimeProblems,
  parseJersey,
  parseJerseyList,
  parseSaves,
  sheetLines,
  sheetProblem,
  timelineOrder,
  type FullTimeState,
  type SquadPlayer,
} from "./match";

const ID = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const squad: SquadPlayer[] = [
  { personId: ID(1), fullName: "Keeper", jerseyNumber: 1, position: "GK", photoUrl: null },
  { personId: ID(2), fullName: "Back", jerseyNumber: 4, position: "DEF", photoUrl: null },
  { personId: ID(3), fullName: "Striker", jerseyNumber: 9, position: "FWD", photoUrl: null },
  { personId: ID(4), fullName: "No Number", jerseyNumber: null, position: "MID", photoUrl: null },
];

describe("parseJersey / parseJerseyList", () => {
  it("reads 0–99", () => {
    expect(parseJersey(" 7 ")).toBe(7);
    expect(parseJersey("0")).toBe(0);
    expect(parseJersey("100")).toBeNull();
    expect(parseJersey("7a")).toBeNull();
  });

  it("splits on commas, spaces and semicolons", () => {
    expect(parseJerseyList("1, 4 9;10,, x")).toEqual({ numbers: [1, 4, 9, 10], invalid: ["x"] });
  });
});

describe("sheetLines / sheetProblem", () => {
  it("matches numbers to the squad, flags unknown and repeated numbers", () => {
    const lines = sheetLines([1, 23, 4, 1], squad);
    expect(lines.map((line) => line.status)).toEqual([
      "matched",
      "unknown",
      "matched",
      "duplicate",
    ]);
    expect(lines[0]).toMatchObject({ player: { fullName: "Keeper" } });
  });

  it("explains what's wrong, or nothing", () => {
    expect(sheetProblem([], 10)).toMatch(/at least one/);
    expect(sheetProblem(sheetLines([1, 1], squad), 10)).toMatch(/twice/);
    expect(sheetProblem(sheetLines([1, 23], squad), 10)).toMatch(/Quick add/);
    expect(sheetProblem(sheetLines([1, 4, 9], squad), 2)).toMatch(/at most 2/);
    expect(sheetProblem(sheetLines([1, 4, 9], squad), 10)).toBeNull();
  });
});

describe("full time", () => {
  const ready: FullTimeState = {
    scoreConfirmed: true,
    needsPens: false,
    homePens: "",
    awayPens: "",
    saves: { [ID(1)]: "4", [ID(2)]: "" },
    notAppeared: [ID(4)],
    cleanSheetOverrides: [{ person_id: ID(2), value: false }],
    motm: ID(3),
    bestDefender: ID(2),
  };

  it("has nothing left to do when complete", () => {
    expect(fullTimeProblems(ready)).toEqual([]);
  });

  it("lists every missing step", () => {
    expect(
      fullTimeProblems({
        ...ready,
        scoreConfirmed: false,
        needsPens: true,
        saves: { [ID(1)]: "x" },
        motm: null,
        bestDefender: null,
      }),
    ).toEqual([
      "Check the score against the paper sheet.",
      "Enter the penalty shootout score.",
      "Saves must be whole numbers.",
      "Pick the Man of the Match.",
      "Pick the Best Defender.",
    ]);
  });

  it("refuses a level shootout", () => {
    expect(fullTimeProblems({ ...ready, needsPens: true, homePens: "3", awayPens: "3" })).toEqual([
      "A shootout has a winner: the scores can't be level.",
    ]);
  });

  it("builds the finish_match payload, dropping zero saves and unneeded pens", () => {
    const payload = finishPayload({ ...ready, homePens: "5", awayPens: "4" });
    expect(payload).toEqual({
      not_appeared: [ID(4)],
      saves: [{ person_id: ID(1), saves: 4 }],
      clean_sheet_overrides: [{ person_id: ID(2), value: false }],
      motm: ID(3),
      best_defender: ID(2),
      home_pens: null,
      away_pens: null,
    });
    expect(finishPayloadSchema.safeParse(payload).success).toBe(true);
  });

  it("sends the shootout when one is needed", () => {
    const payload = finishPayload({ ...ready, needsPens: true, homePens: "5", awayPens: "4" });
    expect([payload.home_pens, payload.away_pens]).toEqual([5, 4]);
  });

  it("reads saves", () => {
    expect(parseSaves("")).toBe(0);
    expect(parseSaves("12")).toBe(12);
    expect(parseSaves("-1")).toBeNull();
  });
});

describe("timelineOrder", () => {
  const event = (id: string, minute: number | null, createdAt: string) => ({
    id,
    minute,
    createdAt,
  });

  it("puts the latest minute first, whatever order the events were entered in", () => {
    const events = [
      event("goal", 12, "2026-12-20T09:01:00Z"), // entered first, minute changed to 12 later
      event("own-goal", 1, "2026-12-20T09:02:00Z"),
      event("card", 20, "2026-12-20T09:20:00Z"),
    ];
    expect(timelineOrder(events).map((e) => e.id)).toEqual(["card", "goal", "own-goal"]);
  });

  it("keeps the newest first within a minute, and events without a minute last", () => {
    const events = [
      event("a", 5, "2026-12-20T09:05:00Z"),
      event("no-minute", null, "2026-12-20T09:30:00Z"),
      event("b", 5, "2026-12-20T09:06:00Z"),
    ];
    expect(timelineOrder(events).map((e) => e.id)).toEqual(["b", "a", "no-minute"]);
  });

  it("doesn't change the list it was given", () => {
    const events = [event("a", 1, "2026-12-20T09:00:00Z"), event("b", 2, "2026-12-20T09:01:00Z")];
    timelineOrder(events);
    expect(events.map((e) => e.id)).toEqual(["a", "b"]);
  });
});
