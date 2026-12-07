import { describe, expect, it } from "vitest";

import {
  dhakaDay,
  groupByDay,
  groupByStage,
  kickoffDay,
  kickoffTime,
  roundName,
} from "./match-format";

const league = { id: "s1", name: "Group stage", type: "league" as const, orderNo: 1 };
const knockout = { id: "s2", name: "Knockouts", type: "knockout" as const, orderNo: 2 };

let n = 0;
function match(fields: Partial<Parameters<typeof roundName>[0]> & { kickoffAt?: string | null }) {
  n += 1;
  return {
    id: `m${n}`,
    kickoffAt: null,
    roundLabel: null,
    roundNo: null,
    matchNo: null,
    stage: league,
    group: null,
    ...fields,
  };
}

describe("times in Bangladesh", () => {
  it("formats kickoff time and day in Asia/Dhaka (UTC+6)", () => {
    expect(kickoffTime("2026-12-20T12:30:00.000Z")).toBe("18:30");
    expect(kickoffTime(null)).toBe("TBC");
    expect(kickoffDay("2026-12-20T12:30:00.000Z")).toBe("Sun 20 Dec");
  });

  it("puts a late-evening UTC time on the next Dhaka day", () => {
    expect(dhakaDay("2026-12-20T19:00:00.000Z")).toBe("2026-12-21");
    expect(dhakaDay("2026-12-20T17:59:00.000Z")).toBe("2026-12-20");
  });
});

describe("roundName", () => {
  it("prefers the round label, then the round number, the group, the stage", () => {
    expect(roundName(match({ roundLabel: "Final", roundNo: 2, stage: knockout }))).toBe("Final");
    expect(roundName(match({ roundNo: 2, stage: knockout }))).toBe("Round 2");
    expect(roundName(match({ group: { id: "g", name: "Group A" } }))).toBe("Group A");
    expect(roundName(match({}))).toBe("Group stage");
  });
});

describe("groupByDay", () => {
  it("groups by Dhaka day, labels today, and puts undated matches last", () => {
    const groups = groupByDay(
      [
        match({ kickoffAt: null }),
        match({ kickoffAt: "2026-12-21T04:00:00.000Z" }),
        match({ kickoffAt: "2026-12-20T10:00:00.000Z" }),
        match({ kickoffAt: "2026-12-20T12:00:00.000Z" }),
      ],
      "2026-12-20",
    );
    expect(groups.map((group) => [group.label, group.matches.length])).toEqual([
      ["Today", 2],
      ["Mon 21 Dec", 1],
      ["Date to be confirmed", 1],
    ]);
  });
});

describe("groupByStage", () => {
  const groupA = { id: "ga", name: "Group A" };
  const groupB = { id: "gb", name: "Group B" };
  const matches = [
    match({ stage: knockout, roundNo: 2, roundLabel: "Final", kickoffAt: "2026-12-21T10:00:00Z" }),
    match({ group: groupB, kickoffAt: "2026-12-20T09:00:00Z" }),
    match({
      stage: knockout,
      roundNo: 1,
      roundLabel: "Semi-final 2",
      kickoffAt: "2026-12-21T06:00:00Z",
    }),
    match({ group: groupA, kickoffAt: "2026-12-20T10:00:00Z" }),
    match({
      stage: knockout,
      roundNo: 1,
      roundLabel: "Semi-final 1",
      kickoffAt: "2026-12-21T05:00:00Z",
    }),
    match({ group: groupA, kickoffAt: "2026-12-20T08:00:00Z" }),
  ];

  it("orders stages, then groups by name or rounds by number, then kickoff", () => {
    const sections = groupByStage(matches);
    expect(sections.map((section) => section.name)).toEqual(["Group stage", "Knockouts"]);
    expect(sections[0]!.blocks.map((block) => [block.title, block.matches.length])).toEqual([
      ["Group A", 2],
      ["Group B", 1],
    ]);
    expect(sections[0]!.blocks[0]!.matches.map((m) => m.kickoffAt)).toEqual([
      "2026-12-20T08:00:00Z",
      "2026-12-20T10:00:00Z",
    ]);
    expect(sections[1]!.blocks.map((block) => [block.title, block.matches.length])).toEqual([
      ["Semi-final", 2],
      ["Final", 1],
    ]);
  });

  it("runs everything backwards for results", () => {
    const sections = groupByStage(matches, { newestFirst: true });
    expect(sections.map((section) => section.name)).toEqual(["Knockouts", "Group stage"]);
    expect(sections[0]!.blocks.map((block) => block.title)).toEqual(["Final", "Semi-final"]);
    expect(sections[0]!.blocks[1]!.matches.map((m) => m.roundLabel)).toEqual([
      "Semi-final 2",
      "Semi-final 1",
    ]);
  });
});
