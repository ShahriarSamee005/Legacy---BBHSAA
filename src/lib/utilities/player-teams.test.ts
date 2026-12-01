import { describe, expect, it } from "vitest";

import { cardTeamProps, splitPlayerTeams } from "./player-teams";

const A = { id: "a", name: "Alpha" };
const B = { id: "b", name: "Bravo" };
const C = { id: "c", name: "Charlie" };

describe("splitPlayerTeams", () => {
  it("returns no teams for a free agent with no history", () => {
    expect(splitPlayerTeams([])).toEqual({ current: null, previous: [] });
  });

  it("finds the current team and lists ended ones, most recently left first", () => {
    expect(
      splitPlayerTeams([
        { team: B, leftAt: "2025-01-01T00:00:00Z" },
        { team: A, leftAt: null },
        { team: C, leftAt: "2026-06-01T00:00:00Z" },
      ]),
    ).toEqual({ current: A, previous: [C, B] });
  });

  it("lists a team once, even after several spells", () => {
    expect(
      splitPlayerTeams([
        { team: B, leftAt: "2024-01-01T00:00:00Z" },
        { team: C, leftAt: "2025-01-01T00:00:00Z" },
        { team: B, leftAt: "2026-01-01T00:00:00Z" },
      ]).previous,
    ).toEqual([B, C]);
  });

  it("never repeats the current team among previous teams", () => {
    expect(
      splitPlayerTeams([
        { team: A, leftAt: "2025-01-01T00:00:00Z" },
        { team: A, leftAt: null },
      ]),
    ).toEqual({ current: A, previous: [] });
  });

  it("skips teams hidden from the public", () => {
    expect(
      splitPlayerTeams([
        { team: null, leftAt: null },
        { team: null, leftAt: "2025-01-01T00:00:00Z" },
        { team: B, leftAt: "2024-01-01T00:00:00Z" },
      ]),
    ).toEqual({ current: null, previous: [B] });
  });
});

describe("cardTeamProps", () => {
  it("maps a team to the card's team props", () => {
    expect(
      cardTeamProps({
        name: "Blue Birds United",
        shortName: "BBU",
        color: "#2460A8",
        logoUrl: "x",
      }),
    ).toEqual({
      teamName: "Blue Birds United",
      teamShortName: "BBU",
      teamLogoUrl: "x",
      teamColor: "#2460A8",
    });
  });

  it("gives the free-agent state without a team", () => {
    expect(cardTeamProps(null)).toEqual({
      teamName: null,
      teamShortName: null,
      teamLogoUrl: null,
      teamColor: null,
    });
  });
});
