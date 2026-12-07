import { TabLinks } from "@/components/shared/tab-links";
import { AwardRow } from "@/features/matches/award-row";
import { LineupList } from "@/features/matches/lineup-list";
import { LiveBadge } from "@/features/matches/live-badge";
import { MatchCard } from "@/features/matches/match-card";
import { MatchTimeline } from "@/features/matches/match-timeline";
import type {
  MatchCardData,
  MatchTeam,
  PublicLineupLine,
  PublicMatch,
} from "@/features/matches/public-queries";
import { Scoreboard } from "@/features/matches/scoreboard";
import { TournamentTile } from "@/features/tournaments/tournament-tile";
import type { Position } from "@/lib/validations/profile";

// Public match samples for /dev/design (step 3.6; design.md 10.5, 11.1). Sample data only: the
// links lead to ids that don't exist.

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
  name: "Lemon Lions",
  shortName: "LEM",
  logoUrl: null,
  color: "#F5D547",
};

const base: MatchCardData = {
  id: id(10),
  status: "scheduled",
  kickoffAt: "2026-12-20T10:00:00.000Z",
  startedAt: null,
  finishedAt: null,
  homeScore: 0,
  awayScore: 0,
  homePens: null,
  awayPens: null,
  winnerTeamId: null,
  roundLabel: "Matchday 1",
  roundNo: null,
  matchNo: 1,
  venue: "School ground",
  stage: { id: id(20), name: "Group stage", type: "league", orderNo: 1 },
  group: { id: id(21), name: "Group A" },
  tournament: { name: "Alumni Cup 2026", slug: "alumni-cup-2026" },
  home: bbu,
  away: owls,
};

// a live match started a few minutes "ago" would tick; a fixed start keeps the sample stable
const CARDS: MatchCardData[] = [
  base,
  {
    ...base,
    id: id(11),
    status: "live",
    startedAt: "2026-12-20T09:00:00.000Z",
    homeScore: 2,
    awayScore: 1,
    home: lions,
  },
  {
    ...base,
    id: id(12),
    status: "finished",
    homeScore: 1,
    awayScore: 1,
    homePens: 4,
    awayPens: 3,
    winnerTeamId: bbu.id,
  },
  { ...base, id: id(13), status: "cancelled", away: lions },
  { ...base, id: id(14), home: null, away: null, roundLabel: "Final", kickoffAt: null },
];

export function MatchCardSamples() {
  return (
    <ul className="flex flex-col gap-2">
      {CARDS.map((match, index) => (
        <li key={match.id}>
          <MatchCard
            match={match}
            context={index === 0 ? "Alumni Cup 2026 · Matchday 1" : undefined}
          />
        </li>
      ))}
    </ul>
  );
}

export function LiveBadgeSamples() {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <LiveBadge />
      <LiveBadge startedAt="2026-12-20T09:00:00.000Z" />
    </div>
  );
}

function lines(team: MatchTeam, players: [string, number, Position][], starters: number) {
  return players.map(([fullName, jerseyNumber, position], index): PublicLineupLine => ({
    personId: id(team === bbu ? 100 + index : 200 + index),
    fullName,
    photoUrl: null,
    jerseyNumber,
    position,
    isStarter: index < starters,
    appeared: index !== players.length - 1 || team !== owls,
  }));
}

const homeLines = lines(
  bbu,
  [
    ["Tanvir Hasan", 1, "GK"],
    ["Rahim Chowdhury", 4, "DEF"],
    ["Sabbir Ahmed", 8, "MID"],
    ["Abdullah Al Mamun Chowdhury", 9, "FWD"],
    ["Nayeem Islam", 14, "MID"],
  ],
  4,
);
const awayLines = lines(
  owls,
  [
    ["Imran Kabir", 1, "GK"],
    ["Fahim Uddin", 5, "DEF"],
    ["Shakil Mia", 7, "FWD"],
    ["Jubayer Alam", 10, "MID"],
    ["Rakib Hasan", 12, "MID"],
  ],
  4,
);

const FINISHED: PublicMatch = {
  ...base,
  id: id(30),
  status: "finished",
  startedAt: "2026-12-20T10:00:00.000Z",
  finishedAt: "2026-12-20T10:40:00.000Z",
  homeScore: 2,
  awayScore: 1,
  winnerTeamId: bbu.id,
  stage: { id: id(22), name: "Knockouts", type: "knockout", orderNo: 2 },
  group: null,
  roundLabel: "Semi-final 1",
  roundNo: 1,
  tournament: {
    id: id(40),
    name: "Alumni Cup 2026",
    slug: "alumni-cup-2026",
    status: "live",
    matchMinutes: 30,
  },
  lineups: { home: homeLines, away: awayLines },
  events: [
    {
      id: id(301),
      teamId: bbu.id,
      type: "goal",
      personId: homeLines[3]!.personId,
      assistPersonId: homeLines[2]!.personId,
      minute: 7,
      createdAt: "2026-12-20T10:07:00.000Z",
    },
    {
      id: id(302),
      teamId: owls.id,
      type: "yellow_card",
      personId: awayLines[1]!.personId,
      assistPersonId: null,
      minute: 15,
      createdAt: "2026-12-20T10:15:00.000Z",
    },
    {
      id: id(303),
      teamId: bbu.id,
      type: "own_goal",
      personId: homeLines[1]!.personId,
      assistPersonId: null,
      minute: 22,
      createdAt: "2026-12-20T10:22:00.000Z",
    },
    {
      id: id(304),
      teamId: owls.id,
      type: "own_goal",
      personId: awayLines[0]!.personId,
      assistPersonId: null,
      minute: 28,
      createdAt: "2026-12-20T10:28:00.000Z",
    },
  ],
  awards: { motm: homeLines[3]!.personId, bestDefender: awayLines[1]!.personId },
  next: { id: id(50), label: "Final (match 5)", side: "home" },
};

export function ScoreboardSamples() {
  return (
    <div className="-mx-4 flex flex-col gap-4 sm:-mx-6 lg:-mx-8">
      <Scoreboard match={{ ...CARDS[1]! }} />
      <Scoreboard match={{ ...CARDS[2]! }} />
      <Scoreboard match={{ ...base, home: null }} />
    </div>
  );
}

export function MatchTimelineSample() {
  return <MatchTimeline match={FINISHED} />;
}

export function LineupListSample() {
  return <LineupList match={FINISHED} />;
}

export function AwardRowSamples() {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <AwardRow
        type="motm"
        personId={homeLines[3]!.personId}
        name="Abdullah Al Mamun Chowdhury"
        teamShortName="BBU"
      />
      <AwardRow
        type="best_defender"
        personId={awayLines[1]!.personId}
        name="Fahim Uddin"
        teamShortName="NOFC"
      />
    </div>
  );
}

export function TabLinksSample() {
  return (
    <div className="-mx-4 sm:-mx-6 lg:-mx-8">
      <TabLinks
        label="Sample sections"
        active="fixtures"
        className="static"
        tabs={["Overview", "Fixtures", "Results", "Teams"].map((label) => ({
          value: label.toLowerCase(),
          label,
          href: "/dev/design",
        }))}
      />
    </div>
  );
}

export function TournamentTileSamples() {
  return (
    <div className="flex flex-col gap-3">
      <TournamentTile
        tournament={{
          id: id(60),
          name: "Alumni Cup 2026",
          slug: "alumni-cup-2026",
          seasonYear: 2026,
          status: "live",
          startDate: "2026-12-20",
          endDate: "2026-12-21",
          logoUrl: null,
          bannerUrl: null,
          teamCount: 8,
        }}
      />
      <TournamentTile
        tournament={{
          id: id(61),
          name: "Winter Sixes",
          slug: "winter-sixes-2026",
          seasonYear: 2026,
          status: "upcoming",
          startDate: null,
          endDate: null,
          logoUrl: null,
          bannerUrl: null,
          teamCount: 1,
        }}
      />
    </div>
  );
}
