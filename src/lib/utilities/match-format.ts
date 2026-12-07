// Formatting and grouping for the public match pages (design.md 10.5, 11.1; step 3.6). Times are
// shown in Bangladesh time (Asia/Dhaka) for everyone, like the builder's fixture times (step 3.3).

const TIME = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});
const DAY = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Dhaka",
});
const DAY_KEY = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: "Asia/Dhaka",
});

/** "18:30" in Bangladesh time, or "TBC" without a kickoff. */
export function kickoffTime(iso: string | null): string {
  return iso ? TIME.format(new Date(iso)) : "TBC";
}

/** "Sat, 20 Dec" in Bangladesh time. */
export function kickoffDay(iso: string): string {
  return DAY.format(new Date(iso));
}

/** The Bangladesh calendar day of a time, "2026-12-20", for grouping and "today". */
export function dhakaDay(iso: string | number | Date): string {
  return DAY_KEY.format(new Date(iso));
}

type Groupable = {
  kickoffAt: string | null;
  roundLabel: string | null;
  roundNo: number | null;
  matchNo: number | null;
  stage: { id: string; name: string; type: "league" | "knockout"; orderNo: number };
  group: { id: string; name: string } | null;
};

/** "Semi-final 1", else "Round 2", else the group, else the stage. */
export function roundName(match: Groupable): string {
  return (
    match.roundLabel ??
    (match.roundNo ? `Round ${match.roundNo}` : null) ??
    match.group?.name ??
    match.stage.name
  );
}

export type DayGroup<T> = { day: string; label: string; matches: T[] };

/** Matches by Bangladesh day, in the order given; matches without a kickoff go last as "Date to be confirmed". */
export function groupByDay<T extends { kickoffAt: string | null }>(
  matches: T[],
  today: string,
): DayGroup<T>[] {
  const groups = new Map<string, DayGroup<T>>();
  for (const match of matches) {
    const day = match.kickoffAt ? dhakaDay(match.kickoffAt) : "";
    const label = !match.kickoffAt
      ? "Date to be confirmed"
      : day === today
        ? "Today"
        : kickoffDay(match.kickoffAt);
    const group = groups.get(day) ?? { day, label, matches: [] };
    group.matches.push(match);
    groups.set(day, group);
  }
  return [...groups.values()].sort(
    (a, b) => (a.day === "" ? 1 : 0) - (b.day === "" ? 1 : 0) || a.day.localeCompare(b.day),
  );
}

export type StageSection<T> = {
  id: string;
  name: string;
  /** One block per group (league) or round (knockout), in play order. */
  blocks: { key: string; title: string; matches: T[] }[];
};

const byKickoff = (a: Groupable, b: Groupable) =>
  (a.kickoffAt ?? "9999").localeCompare(b.kickoffAt ?? "9999") ||
  (a.matchNo ?? 9999) - (b.matchNo ?? 9999);

/**
 * Fixtures or results grouped as design.md 11.1 says: by stage (stage order), then by group for a
 * league stage or by round for a knockout stage; matches by kickoff, then match number. With
 * `newestFirst` (results) the blocks and matches run backwards.
 */
export function groupByStage<T extends Groupable>(
  matches: T[],
  { newestFirst = false }: { newestFirst?: boolean } = {},
): StageSection<T>[] {
  const stages = new Map<string, { orderNo: number; section: StageSection<T> }>();
  for (const match of [...matches].sort(byKickoff)) {
    const entry = stages.get(match.stage.id) ?? {
      orderNo: match.stage.orderNo,
      section: { id: match.stage.id, name: match.stage.name, blocks: [] },
    };
    stages.set(match.stage.id, entry);
    const league = match.stage.type === "league";
    const key = league
      ? `group:${match.group?.id ?? "none"}`
      : `round:${match.roundNo ?? 0}:${match.roundNo ? "" : (match.roundLabel ?? "")}`;
    const title = league
      ? (match.group?.name ?? match.stage.name)
      : match.roundNo
        ? (match.roundLabel?.replace(/\s+\d+$/, "") ?? `Round ${match.roundNo}`)
        : (match.roundLabel ?? match.stage.name);
    let block = entry.section.blocks.find((candidate) => candidate.key === key);
    if (!block) {
      block = { key, title, matches: [] };
      entry.section.blocks.push(block);
    }
    block.matches.push(match);
  }
  const sections = [...stages.values()]
    .sort((a, b) => a.orderNo - b.orderNo)
    .map((entry) => entry.section);
  for (const section of sections) {
    section.blocks.sort((a, b) => {
      const round = (key: string) => Number(key.split(":")[1]) || 0;
      return a.key.startsWith("round:") && b.key.startsWith("round:")
        ? round(a.key) - round(b.key)
        : a.title.localeCompare(b.title);
    });
  }
  if (!newestFirst) return sections;
  return sections.reverse().map((section) => ({
    ...section,
    blocks: [...section.blocks].reverse().map((block) => ({
      ...block,
      matches: [...block.matches].reverse(),
    })),
  }));
}

/** Today's Bangladesh calendar day ("2026-12-20"). */
export function todayInDhaka(now: Date = new Date()): string {
  return dhakaDay(now);
}
