import { EmptyState } from "@/components/shared/empty-state";
import type { MatchCardData, MatchTeam } from "@/features/matches/public-queries";
import { FormGuide, ResultPill } from "@/features/statistics/form-guide";
import type { RecentMatch, TournamentStatLine } from "@/features/statistics/queries";
import { RecentMatches } from "@/features/statistics/recent-matches";
import { StatGrid } from "@/features/statistics/stat-grid";
import { StatIcon, StatTile } from "@/features/statistics/stat-tile";
import type { MatchContribution, StatTotals } from "@/features/statistics/stats-format";
import { TournamentStats } from "@/features/statistics/tournament-stats";

// Player stats samples for /dev/design (step 4.2; design.md 10.4, 11.1). Sample data only: the
// links lead to ids and slugs that don't exist.

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const bbu: MatchTeam = {
  id: id(1),
  name: "Blue Birds United",
  shortName: "BBU",
  logoUrl: null,
  color: "#2460A8",
};
const owls: MatchTeam = {
  id: id(2),
  name: "Night Owls FC",
  shortName: "NOFC",
  logoUrl: null,
  color: "#0B1020",
};
const lions: MatchTeam = {
  id: id(3),
  name: "The Sylhet Old Boys Veterans Football Club",
  shortName: "SOBV",
  logoUrl: null,
  color: "#FFF4B0",
};

const CAREER: StatTotals = {
  appearances: 24,
  starts: 21,
  goals: 17,
  assists: 9,
  cleanSheets: 3,
  saves: 0,
  motm: 6,
  bestDefender: 1,
  yellows: 2,
  reds: 1,
};

const TOURNAMENTS: TournamentStatLine[] = [
  {
    tournament: { id: id(30), name: "Alumni Cup", slug: "sample-alumni-cup", seasonYear: 2026 },
    totals: { ...CAREER, appearances: 5, starts: 5, goals: 4, assists: 1, motm: 2 },
  },
  {
    tournament: { id: id(31), name: "Founders Cup", slug: "sample-founders-cup", seasonYear: 2025 },
    totals: {
      ...CAREER,
      appearances: 1,
      starts: 0,
      goals: 0,
      assists: 1,
      motm: 0,
      yellows: 0,
      reds: 0,
    },
  },
];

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

const match = (n: number, over: Partial<MatchCardData>): MatchCardData => ({
  id: id(n),
  status: "finished",
  kickoffAt: "2026-12-20T04:00:00.000Z",
  startedAt: "2026-12-20T04:00:00.000Z",
  finishedAt: "2026-12-20T04:40:00.000Z",
  homeScore: 0,
  awayScore: 0,
  homePens: null,
  awayPens: null,
  winnerTeamId: null,
  roundLabel: "Matchday 1",
  roundNo: null,
  matchNo: n,
  venue: "School ground",
  stage: { id: id(20), name: "Group stage", type: "league", orderNo: 1 },
  group: { id: id(21), name: "Group A" },
  tournament: { name: "Alumni Cup 2026", slug: "sample-alumni-cup" },
  home: bbu,
  away: owls,
  ...over,
});

const RECENT: RecentMatch[] = [
  {
    match: match(40, {
      homeScore: 1,
      awayScore: 1,
      homePens: 4,
      awayPens: 3,
      winnerTeamId: bbu.id,
      roundLabel: "Final",
      stage: { id: id(22), name: "Knockouts", type: "knockout", orderNo: 2 },
      group: null,
    }),
    team: bbu,
    opponent: owls,
    goalsFor: 1,
    goalsAgainst: 1,
    result: "D",
    ownPens: 4,
    otherPens: 3,
    contribution: { ...quiet, goals: 1, ownGoals: 1, motm: true },
  },
  {
    match: match(41, { homeScore: 3, awayScore: 0, home: bbu, away: lions }),
    team: bbu,
    opponent: lions,
    goalsFor: 3,
    goalsAgainst: 0,
    result: "W",
    ownPens: null,
    otherPens: null,
    contribution: { ...quiet, goals: 2, assists: 1, cleanSheet: true, yellows: 1 },
  },
  {
    match: match(42, {
      homeScore: 2,
      awayScore: 0,
      home: owls,
      away: bbu,
      roundLabel: "Matchday 2",
    }),
    team: bbu,
    opponent: owls,
    goalsFor: 0,
    goalsAgainst: 2,
    result: "L",
    ownPens: null,
    otherPens: null,
    contribution: { ...quiet, isStarter: false },
  },
];

export function StatTileSamples() {
  return (
    <ul className="grid max-w-md grid-cols-2 gap-2">
      <li>
        <StatTile icon={<StatIcon kind="goals" />} value={17} label="Goals" />
      </li>
      <li>
        <StatTile icon={<StatIcon kind="reds" />} value={1} label="Red cards" />
      </li>
      <li>
        <StatTile
          icon={<ResultPill result="W" className="size-6 text-[12px]" />}
          value={8}
          label="Won"
        />
      </li>
      <li>
        <StatTile icon={<StatIcon kind="tournaments" />} value={3} label="Tournaments" />
      </li>
    </ul>
  );
}

export function StatGridSample() {
  return <StatGrid totals={CAREER} />;
}

export function FormGuideSamples() {
  return (
    <div className="flex flex-col gap-3">
      <FormGuide results={["W", "D", "L", "W", "W"]} />
      <FormGuide results={["L", "D"]} />
    </div>
  );
}

export function TournamentStatsSample() {
  return <TournamentStats lines={TOURNAMENTS} />;
}

export function RecentMatchesSample() {
  return <RecentMatches matches={RECENT} />;
}

export function StatsEmptySample() {
  return <EmptyState message="No matches yet. Stats show here after the first match." />;
}
