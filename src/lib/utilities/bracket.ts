// Knockout bracket layout (prd.md R5, R7; schema.md 4.4 `round_no`, `next_match_id`,
// `next_match_side`; design.md 10.4 `Bracket`; step 4.3). Pure: it places the matches of one
// knockout stage and draws the links between them; the component only paints the result.
//
// - Rounds are columns, ordered by `round_no`. A match without `round_no` goes one column after
//   its latest feeder (a match with no feeder: the first column).
// - Each match is drawn next to the match its winner goes to: a match with feeders sits at the
//   middle of them; a match without feeders takes the next free row. Trees with more matches come
//   first, so a third-place match sits under the final, not above it.
// - A link is `won` once the feeding match is finished with a winner (the winner path, drawn in
//   --primary).

export type BracketSide = "home" | "away";

export type BracketMatchInput = {
  id: string;
  roundNo: number | null;
  roundLabel: string | null;
  matchNo: number | null;
  nextMatchId: string | null;
  nextMatchSide: BracketSide | null;
  status: "scheduled" | "live" | "finished" | "cancelled";
  winnerTeamId: string | null;
};

export type BracketGeometry = {
  boxWidth: number;
  boxHeight: number;
  columnGap: number;
  rowGap: number;
  /** Where a link meets a box, from the box's top: the home row's and the away row's middle. */
  sideY: Record<BracketSide, number>;
};

export type PlacedMatch<T> = {
  match: T;
  column: number;
  x: number;
  y: number;
  /** The matches whose winners fill this match's home and away slots. */
  feeders: Record<BracketSide, T | null>;
};

export type BracketLink = {
  fromId: string;
  toId: string;
  side: BracketSide;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  won: boolean;
};

export type BracketLayout<T> = {
  columns: { title: string; matches: PlacedMatch<T>[] }[];
  links: BracketLink[];
  width: number;
  height: number;
};

const byMatchNo = (a: BracketMatchInput, b: BracketMatchInput) =>
  (a.matchNo ?? Number.MAX_SAFE_INTEGER) - (b.matchNo ?? Number.MAX_SAFE_INTEGER) ||
  a.id.localeCompare(b.id);

/** "Semi-final 1" and "Semi-final 2" → "Semi-final"; mixed or missing labels → "Round n". */
export function roundTitle(labels: (string | null)[], columnNumber: number): string {
  const stems = labels.map((label) => label?.trim().replace(/\s*\d+$/, "") ?? "");
  const first = stems[0];
  if (first && stems.every((stem) => stem === first)) return first;
  return `Round ${columnNumber}`;
}

/** "Winner of Semi-final 1" for an empty slot, from the match that feeds it. */
export function winnerOf(feeder: BracketMatchInput | null): string {
  if (!feeder) return "TBD";
  const name = feeder.roundLabel?.trim() || (feeder.matchNo ? `match ${feeder.matchNo}` : null);
  return name ? `Winner of ${name}` : "TBD";
}

export function layoutBracket<T extends BracketMatchInput>(
  matches: T[],
  geometry: BracketGeometry,
): BracketLayout<T> {
  const byId = new Map(matches.map((match) => [match.id, match]));
  const feedersOf = new Map<string, T[]>();
  for (const match of [...matches].sort(byMatchNo)) {
    if (!match.nextMatchId || !byId.has(match.nextMatchId)) continue;
    const list = feedersOf.get(match.nextMatchId) ?? [];
    list.push(match);
    feedersOf.set(match.nextMatchId, list);
  }
  // home side first, then away (matchNo order within a side)
  for (const list of feedersOf.values()) {
    list.sort(
      (a, b) => (a.nextMatchSide === "away" ? 1 : 0) - (b.nextMatchSide === "away" ? 1 : 0),
    );
  }

  // Effective round: round_no, else one after the latest feeder.
  const round = new Map<string, number>();
  const visiting = new Set<string>();
  const roundOf = (match: T): number => {
    const known = round.get(match.id);
    if (known !== undefined) return known;
    if (match.roundNo !== null) {
      round.set(match.id, match.roundNo);
      return match.roundNo;
    }
    if (visiting.has(match.id)) return 1; // a broken loop of links
    visiting.add(match.id);
    const feeders = feedersOf.get(match.id) ?? [];
    const value = feeders.length ? Math.max(...feeders.map(roundOf)) + 1 : 1;
    visiting.delete(match.id);
    round.set(match.id, value);
    return value;
  };
  const rounds = [...new Set(matches.map(roundOf))].sort((a, b) => a - b);
  const columnOf = (match: T) => rounds.indexOf(roundOf(match));

  // Tree sizes, so bigger trees are placed first.
  const sizeOf = (match: T, seen = new Set<string>()): number => {
    if (seen.has(match.id)) return 0;
    seen.add(match.id);
    return 1 + (feedersOf.get(match.id) ?? []).reduce((sum, f) => sum + sizeOf(f, seen), 0);
  };
  const roots = matches
    .filter((match) => !match.nextMatchId || !byId.has(match.nextMatchId))
    .sort((a, b) => sizeOf(b) - sizeOf(a) || byMatchNo(a, b));

  const rowStep = geometry.boxHeight + geometry.rowGap;
  const columnStep = geometry.boxWidth + geometry.columnGap;
  const top = new Map<string, number>();
  let nextRow = 0;
  const place = (match: T) => {
    if (top.has(match.id)) return;
    top.set(match.id, Number.NaN); // guards against loops
    const feeders = feedersOf.get(match.id) ?? [];
    feeders.forEach(place);
    const placed = feeders.map((f) => top.get(f.id)!).filter((y) => !Number.isNaN(y));
    if (placed.length === 0) {
      top.set(match.id, nextRow * rowStep);
      nextRow += 1;
    } else {
      top.set(match.id, placed.reduce((sum, y) => sum + y, 0) / placed.length);
    }
  };
  roots.forEach(place);
  // anything left (only in a loop of links) gets its own row
  for (const match of [...matches].sort(byMatchNo)) {
    if (Number.isNaN(top.get(match.id) ?? Number.NaN)) {
      top.set(match.id, nextRow * rowStep);
      nextRow += 1;
    }
  }

  const placedById = new Map<string, PlacedMatch<T>>();
  for (const match of matches) {
    const feeders = feedersOf.get(match.id) ?? [];
    placedById.set(match.id, {
      match,
      column: columnOf(match),
      x: columnOf(match) * columnStep,
      y: top.get(match.id)!,
      feeders: {
        home: feeders.find((f) => f.nextMatchSide === "home") ?? null,
        away: feeders.find((f) => f.nextMatchSide === "away") ?? null,
      },
    });
  }

  const columns = rounds.map((_, index) => {
    const inColumn = [...placedById.values()]
      .filter((placed) => placed.column === index)
      .sort((a, b) => a.y - b.y || byMatchNo(a.match, b.match));
    return {
      title: roundTitle(
        inColumn.map((placed) => placed.match.roundLabel),
        index + 1,
      ),
      matches: inColumn,
    };
  });

  const links: BracketLink[] = [];
  for (const placed of placedById.values()) {
    const { match } = placed;
    const next = match.nextMatchId ? placedById.get(match.nextMatchId) : undefined;
    if (!next || !match.nextMatchSide) continue;
    links.push({
      fromId: match.id,
      toId: next.match.id,
      side: match.nextMatchSide,
      x1: placed.x + geometry.boxWidth,
      y1: placed.y + geometry.boxHeight / 2,
      x2: next.x,
      y2: next.y + geometry.sideY[match.nextMatchSide],
      won: match.status === "finished" && match.winnerTeamId !== null,
    });
  }

  const ys = [...placedById.values()].map((placed) => placed.y);
  return {
    columns,
    links,
    width: rounds.length ? rounds.length * columnStep - geometry.columnGap : 0,
    height: ys.length ? Math.max(...ys) + geometry.boxHeight : 0,
  };
}
