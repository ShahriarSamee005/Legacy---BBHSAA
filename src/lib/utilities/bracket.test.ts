import { describe, expect, it } from "vitest";

import {
  layoutBracket,
  roundTitle,
  winnerOf,
  type BracketGeometry,
  type BracketMatchInput,
} from "./bracket";

const G: BracketGeometry = {
  boxWidth: 100,
  boxHeight: 60,
  columnGap: 20,
  rowGap: 10,
  sideY: { home: 30, away: 50 },
};

function m(id: string, over: Partial<BracketMatchInput> = {}): BracketMatchInput {
  return {
    id,
    roundNo: null,
    roundLabel: null,
    matchNo: null,
    nextMatchId: null,
    nextMatchSide: null,
    status: "scheduled",
    winnerTeamId: null,
    ...over,
  };
}

const ids = (layout: ReturnType<typeof layoutBracket>) =>
  layout.columns.map((column) => column.matches.map((placed) => placed.match.id));

describe("roundTitle", () => {
  it("drops the match number when every label shares it", () => {
    expect(roundTitle(["Semi-final 1", "Semi-final 2"], 1)).toBe("Semi-final");
    expect(roundTitle(["Final"], 2)).toBe("Final");
  });

  it("falls back to Round n for mixed or missing labels", () => {
    expect(roundTitle(["Final", "Third place"], 3)).toBe("Round 3");
    expect(roundTitle([null, "Semi-final 2"], 1)).toBe("Round 1");
    expect(roundTitle([], 2)).toBe("Round 2");
  });
});

describe("winnerOf", () => {
  it("names the feeding match", () => {
    expect(winnerOf(m("a", { roundLabel: "Semi-final 1" }))).toBe("Winner of Semi-final 1");
    expect(winnerOf(m("a", { matchNo: 7 }))).toBe("Winner of match 7");
    expect(winnerOf(m("a"))).toBe("TBD");
    expect(winnerOf(null)).toBe("TBD");
  });
});

describe("layoutBracket", () => {
  it("places two semi-finals in the first column and the final between them", () => {
    const layout = layoutBracket(
      [
        m("final", { roundNo: 2, roundLabel: "Final", matchNo: 3 }),
        m("sf2", {
          roundNo: 1,
          roundLabel: "Semi-final 2",
          matchNo: 2,
          nextMatchId: "final",
          nextMatchSide: "away",
        }),
        m("sf1", {
          roundNo: 1,
          roundLabel: "Semi-final 1",
          matchNo: 1,
          nextMatchId: "final",
          nextMatchSide: "home",
          status: "finished",
          winnerTeamId: "t1",
        }),
      ],
      G,
    );
    expect(ids(layout)).toEqual([["sf1", "sf2"], ["final"]]);
    expect(layout.columns.map((column) => column.title)).toEqual(["Semi-final", "Final"]);
    const [sf1, sf2] = layout.columns[0]!.matches;
    const final = layout.columns[1]!.matches[0]!;
    expect([sf1!.y, sf2!.y, final.y]).toEqual([0, 70, 35]);
    expect(final.x).toBe(120);
    expect(final.feeders.home?.id).toBe("sf1");
    expect(final.feeders.away?.id).toBe("sf2");
    expect(layout.width).toBe(220);
    expect(layout.height).toBe(130);
    expect(layout.links).toEqual(
      expect.arrayContaining([
        { fromId: "sf1", toId: "final", side: "home", x1: 100, y1: 30, x2: 120, y2: 65, won: true },
        {
          fromId: "sf2",
          toId: "final",
          side: "away",
          x1: 100,
          y1: 100,
          x2: 120,
          y2: 85,
          won: false,
        },
      ]),
    );
  });

  it("puts the home feeder above the away feeder whatever the match numbers", () => {
    const layout = layoutBracket(
      [
        m("final", { roundNo: 2 }),
        m("a", { roundNo: 1, matchNo: 1, nextMatchId: "final", nextMatchSide: "away" }),
        m("b", { roundNo: 1, matchNo: 2, nextMatchId: "final", nextMatchSide: "home" }),
      ],
      G,
    );
    expect(ids(layout)[0]).toEqual(["b", "a"]);
  });

  it("orders the first round by where the winners go, for an eight-team bracket", () => {
    const qf = (n: number, next: string, side: "home" | "away") =>
      m(`qf${n}`, { roundNo: 1, matchNo: n, nextMatchId: next, nextMatchSide: side });
    const layout = layoutBracket(
      [
        m("final", { roundNo: 3, matchNo: 7 }),
        m("sf1", { roundNo: 2, matchNo: 5, nextMatchId: "final", nextMatchSide: "home" }),
        m("sf2", { roundNo: 2, matchNo: 6, nextMatchId: "final", nextMatchSide: "away" }),
        qf(1, "sf2", "home"),
        qf(2, "sf1", "home"),
        qf(3, "sf2", "away"),
        qf(4, "sf1", "away"),
      ],
      G,
    );
    expect(ids(layout)).toEqual([["qf2", "qf4", "qf1", "qf3"], ["sf1", "sf2"], ["final"]]);
    const ys = layout.columns.map((column) => column.matches.map((placed) => placed.y));
    expect(ys).toEqual([[0, 70, 140, 210], [35, 175], [105]]);
  });

  it("keeps a third-place match under the final", () => {
    const layout = layoutBracket(
      [
        m("third", { roundNo: 2, roundLabel: "Third place", matchNo: 3 }),
        m("final", { roundNo: 2, roundLabel: "Final", matchNo: 4 }),
        m("sf1", { roundNo: 1, matchNo: 1, nextMatchId: "final", nextMatchSide: "home" }),
        m("sf2", { roundNo: 1, matchNo: 2, nextMatchId: "final", nextMatchSide: "away" }),
      ],
      G,
    );
    expect(ids(layout)[1]).toEqual(["final", "third"]);
    expect(layout.columns[1]!.title).toBe("Round 2");
    expect(layout.columns[1]!.matches[1]!.y).toBe(140);
  });

  it("works out missing round numbers from the links", () => {
    const layout = layoutBracket(
      [
        m("final"),
        m("sf1", { nextMatchId: "final", nextMatchSide: "home" }),
        m("sf2", { nextMatchId: "final", nextMatchSide: "away" }),
      ],
      G,
    );
    expect(ids(layout)).toEqual([["sf1", "sf2"], ["final"]]);
  });

  it("lines a match with one feeder up with that feeder (a bye)", () => {
    const layout = layoutBracket(
      [
        m("final", { roundNo: 2 }),
        m("sf1", { roundNo: 1, nextMatchId: "final", nextMatchSide: "home" }),
      ],
      G,
    );
    expect(layout.columns[1]!.matches[0]!.y).toBe(layout.columns[0]!.matches[0]!.y);
    expect(layout.columns[1]!.matches[0]!.feeders.away).toBeNull();
  });

  it("draws a single final alone and an empty stage as nothing", () => {
    const single = layoutBracket([m("final", { roundNo: 1, roundLabel: "Final" })], G);
    expect(ids(single)).toEqual([["final"]]);
    expect(single.links).toEqual([]);
    expect([single.width, single.height]).toEqual([100, 60]);
    expect(layoutBracket([], G)).toEqual({ columns: [], links: [], width: 0, height: 0 });
  });

  it("ignores a link to a match outside the stage and survives a loop of links", () => {
    const outside = layoutBracket(
      [m("a", { roundNo: 1, nextMatchId: "elsewhere", nextMatchSide: "home" })],
      G,
    );
    expect(outside.links).toEqual([]);
    const loop = layoutBracket(
      [
        m("a", { nextMatchId: "b", nextMatchSide: "home" }),
        m("b", { nextMatchId: "a", nextMatchSide: "home" }),
      ],
      G,
    );
    expect(loop.columns.flatMap((column) => column.matches)).toHaveLength(2);
  });
});
