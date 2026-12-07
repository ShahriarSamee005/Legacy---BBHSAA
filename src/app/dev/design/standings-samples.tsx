import { EmptyState } from "@/components/shared/empty-state";
import { LeaderboardList, LeaderboardSkeleton } from "@/features/leaderboards/leaderboard-list";
import type { LeaderboardEntry } from "@/features/leaderboards/queries";
import type { MatchCardData, MatchTeam } from "@/features/matches/public-queries";
import { Bracket, BracketSkeleton, type BracketMatch } from "@/features/tournaments/bracket";
import type { StandingsRow } from "@/features/tournaments/public-queries";
import { StandingsTable, StandingsTableSkeleton } from "@/features/tournaments/standings-table";
import { tiebreakerSentence } from "@/lib/utilities/standings";

// Tables and leaderboards samples for /dev/design (step 4.3; design.md 10.4, 11.1). Sample data
// only: the links lead to ids that don't exist.

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const team = (n: number, name: string, shortName: string, color: string): MatchTeam => ({
  id: id(n),
  name,
  shortName,
  logoUrl: null,
  color,
});
const TEAMS = [
  team(1, "Blue Birds United", "BBU", "#2460A8"),
  team(2, "Night Owls FC", "NOFC", "#0B1020"),
  team(3, "Lemon Lions", "LEM", "#F5D547"),
  team(4, "Crimson Kestrels Athletic Club", "CKA", "#B42318"),
  team(5, "Green Herons", "GRH", "#15803D"),
  team(6, "Silver Swifts", "SSW", "#A3B1CC"),
  team(7, "Orange Orioles", "ORO", "#F79009"),
  team(8, "Purple Robins", "PRB", "#7A5AF8"),
] as const;
const [bbu, owls, lions, kestrels, herons, swifts, orioles, robins] = TEAMS;
const teamMap = new Map<string, MatchTeam>(TEAMS.map((t) => [t.id, t]));

const row = (
  t: MatchTeam,
  rank: number,
  [p, w, d, l, gf, ga]: [number, number, number, number, number, number],
): StandingsRow => ({
  groupId: id(90),
  teamId: t.id,
  played: p,
  won: w,
  drawn: d,
  lost: l,
  goalsFor: gf,
  goalsAgainst: ga,
  goalDiff: gf - ga,
  points: w * 3 + d,
  rank,
});

export function StandingsTableSamples() {
  return (
    <div className="flex flex-col gap-4">
      {/* Lions and Kestrels level on everything after head-to-head: they share 3rd */}
      <StandingsTable
        label="Group A table"
        teams={teamMap}
        rows={[
          row(bbu, 1, [3, 2, 1, 0, 7, 2]),
          row(owls, 2, [3, 2, 0, 1, 5, 4]),
          row(lions, 3, [3, 1, 0, 2, 3, 5]),
          row(kestrels, 3, [3, 1, 0, 2, 3, 5]),
        ]}
      />
      <p className="text-[13px] text-text-muted">
        {tiebreakerSentence(["points", "goal_diff", "goals_for", "head_to_head"])} Only finished
        matches count.
      </p>
      <StandingsTable
        label="Group B table, before the first match"
        teams={teamMap}
        rows={[row(herons, 1, [0, 0, 0, 0, 0, 0]), row(swifts, 1, [0, 0, 0, 0, 0, 0])]}
      />
    </div>
  );
}

const base: MatchCardData = {
  id: id(100),
  status: "scheduled",
  kickoffAt: "2026-12-20T10:00:00.000Z",
  startedAt: null,
  finishedAt: null,
  homeScore: 0,
  awayScore: 0,
  homePens: null,
  awayPens: null,
  winnerTeamId: null,
  roundLabel: null,
  roundNo: null,
  matchNo: null,
  venue: "School ground",
  stage: { id: id(80), name: "Knockouts", type: "knockout", orderNo: 2 },
  group: null,
  tournament: { name: "Alumni Cup 2026", slug: "alumni-cup-2026" },
  home: null,
  away: null,
};

const ko = (n: number, over: Partial<BracketMatch>): BracketMatch => ({
  ...base,
  id: id(n),
  matchNo: n - 100,
  nextMatchId: null,
  nextMatchSide: null,
  ...over,
});

// Four teams: semi 1 finished, semi 2 won on penalties (winner path), the final live.
const FOUR: BracketMatch[] = [
  ko(101, {
    roundNo: 1,
    roundLabel: "Semi-final 1",
    status: "finished",
    home: bbu,
    away: owls,
    homeScore: 2,
    awayScore: 1,
    winnerTeamId: bbu.id,
    nextMatchId: id(103),
    nextMatchSide: "home",
  }),
  ko(102, {
    roundNo: 1,
    roundLabel: "Semi-final 2",
    status: "finished",
    home: lions,
    away: kestrels,
    homeScore: 1,
    awayScore: 1,
    homePens: 3,
    awayPens: 4,
    winnerTeamId: kestrels.id,
    nextMatchId: id(103),
    nextMatchSide: "away",
  }),
  ko(103, {
    roundNo: 2,
    roundLabel: "Final",
    status: "live",
    startedAt: "2026-12-20T12:00:00.000Z",
    home: bbu,
    away: kestrels,
    homeScore: 1,
    awayScore: 0,
  }),
];

// Eight teams with a third-place match: two quarter-finals played, the rest waiting.
const qf = (n: number, label: string, next: number, side: "home" | "away", over = {}) =>
  ko(n, { roundNo: 1, roundLabel: label, nextMatchId: id(next), nextMatchSide: side, ...over });
const EIGHT: BracketMatch[] = [
  qf(111, "Quarter-final 1", 115, "home", {
    status: "finished",
    home: bbu,
    away: robins,
    homeScore: 3,
    awayScore: 0,
    winnerTeamId: bbu.id,
  }),
  qf(112, "Quarter-final 2", 115, "away", {
    status: "finished",
    home: owls,
    away: orioles,
    homeScore: 0,
    awayScore: 2,
    winnerTeamId: orioles.id,
  }),
  qf(113, "Quarter-final 3", 116, "home", { home: lions, away: swifts }),
  qf(114, "Quarter-final 4", 116, "away", { home: kestrels, away: herons, status: "cancelled" }),
  ko(115, {
    roundNo: 2,
    roundLabel: "Semi-final 1",
    home: bbu,
    away: orioles,
    nextMatchId: id(117),
    nextMatchSide: "home",
  }),
  ko(116, { roundNo: 2, roundLabel: "Semi-final 2", nextMatchId: id(117), nextMatchSide: "away" }),
  ko(117, { roundNo: 3, roundLabel: "Final", kickoffAt: null }),
  ko(118, { roundNo: 3, roundLabel: "Third place", kickoffAt: null }),
];

export function BracketSamples() {
  return (
    <div className="flex flex-col gap-6">
      <Bracket matches={FOUR} label="Sample bracket, four teams" />
      <Bracket matches={EIGHT} label="Sample bracket, eight teams" />
      <Bracket
        matches={[ko(121, { roundNo: 1, roundLabel: "Final" })]}
        label="Sample bracket, a final waiting for its teams"
      />
    </div>
  );
}

const entry = (
  n: number,
  fullName: string,
  t: MatchTeam | null,
  value: number,
  rank: number,
): LeaderboardEntry => ({ personId: id(200 + n), fullName, photoUrl: null, team: t, value, rank });

const SCORERS: LeaderboardEntry[] = [
  entry(1, "Rafiq Hasan", bbu, 7, 1),
  entry(2, "Tanvir Ahmed Chowdhury Khan", kestrels, 5, 2),
  entry(3, "Imran Kabir", owls, 5, 2),
  entry(4, "Sakib Rahman", lions, 3, 4),
  entry(5, "Nayeem Islam", null, 2, 5),
  entry(6, "Fahim Uddin", herons, 1, 6),
];

export function LeaderboardListSamples() {
  return <LeaderboardList entries={SCORERS} unit="Goals" label="Sample goals leaderboard" podium />;
}

export function TopScorersSample() {
  return (
    <section aria-label="Top scorers sample" className="flex max-w-[360px] flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-display text-2xl font-bold">Top scorers</h3>
        <span className="text-[15px] font-semibold text-primary">See all</span>
      </div>
      <p className="-mt-2 text-[13px] text-text-muted">Alumni Cup 2026</p>
      <LeaderboardList entries={SCORERS.slice(0, 5)} unit="Goals" label="Sample top scorers" />
    </section>
  );
}

export function TablesEmptySamples() {
  return (
    <div className="flex flex-col gap-3">
      <EmptyState message="No stages yet. Tables and the bracket show here once they're set up." />
      <EmptyState message="No clean sheets yet. The leaderboard fills in as matches finish." />
    </div>
  );
}

export function TablesSkeletonSamples() {
  return (
    <div className="flex flex-col gap-6">
      <StandingsTableSkeleton />
      <BracketSkeleton />
      <LeaderboardSkeleton rows={3} />
    </div>
  );
}
