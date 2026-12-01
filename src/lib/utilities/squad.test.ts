import { describe, expect, it } from "vitest";

import { groupSquad, sortSquad, type SquadSortable } from "./squad";

const p = (fullName: string, position: SquadSortable["position"], jerseyNumber: number | null) => ({
  fullName,
  position,
  jerseyNumber,
});

describe("sortSquad", () => {
  it("orders GK → DEF → MID → FWD", () => {
    const sorted = sortSquad([
      p("F", "FWD", 9),
      p("M", "MID", 8),
      p("G", "GK", 1),
      p("D", "DEF", 4),
    ]);
    expect(sorted.map((m) => m.position)).toEqual(["GK", "DEF", "MID", "FWD"]);
  });

  it("orders by jersey number within a position, players without one last", () => {
    const sorted = sortSquad([p("A", "DEF", null), p("B", "DEF", 5), p("C", "DEF", 2)]);
    expect(sorted.map((m) => m.fullName)).toEqual(["C", "B", "A"]);
  });

  it("orders by name when numbers match (both missing)", () => {
    const sorted = sortSquad([
      p("zara", "MID", null),
      p("Adil", "MID", null),
      p("bilal", "MID", null),
    ]);
    expect(sorted.map((m) => m.fullName)).toEqual(["Adil", "bilal", "zara"]);
  });

  it("does not change the input array", () => {
    const input = [p("B", "FWD", 9), p("A", "GK", 1)];
    sortSquad(input);
    expect(input[0]!.fullName).toBe("B");
  });
});

describe("groupSquad", () => {
  it("groups by position in order and leaves out empty positions", () => {
    const groups = groupSquad([p("F2", "FWD", 11), p("G", "GK", 1), p("F1", "FWD", 9)]);
    expect(groups.map((g) => g.position)).toEqual(["GK", "FWD"]);
    expect(groups[1]!.members.map((m) => m.fullName)).toEqual(["F1", "F2"]);
  });

  it("returns no groups for an empty squad", () => {
    expect(groupSquad([])).toEqual([]);
  });
});
