"use client";

import { ConsoleHeader, MatchClock } from "@/features/matches/console-header";
import { EventPad } from "@/features/matches/event-pad";
import { EventTimeline } from "@/features/matches/event-timeline";
import { FinishedSummary } from "@/features/matches/finished-summary";
import { FullTimeChecklist } from "@/features/matches/full-time-checklist";
import { JerseySheetInput } from "@/features/matches/jersey-sheet-input";
import { applyPending, type QueueEntry } from "@/features/matches/offline/operations";
import type { ConsoleMatch, ConsoleTeam, LineupLine } from "@/features/matches/queries";
import { OfflineBar, SaveStatus } from "@/features/matches/save-status";
import type { SquadPlayer } from "@/lib/validations/match";

// Match console samples for /dev/design (step 3.4). Sample data only: saving fails here (you
// aren't acting as an admin on a real match).

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

function squad(base: number, names: [string, number, SquadPlayer["position"]][]): SquadPlayer[] {
  return names.map(([fullName, jerseyNumber, position], index) => ({
    personId: id(base + index),
    fullName,
    jerseyNumber,
    position,
    photoUrl: null,
  }));
}

function lineup(players: SquadPlayer[], starters: number): LineupLine[] {
  return players.map((player, index) => ({
    personId: player.personId,
    fullName: player.fullName,
    photoUrl: null,
    sheetOrder: index + 1,
    jerseyNumber: player.jerseyNumber,
    position: player.position,
    isStarter: index < starters,
    appeared: true,
  }));
}

const bbuSquad = squad(100, [
  ["Tanvir Hasan", 1, "GK"],
  ["Rahim Chowdhury", 4, "DEF"],
  ["Sabbir Ahmed", 8, "MID"],
  ["Arif Rahman", 9, "FWD"],
  ["Nayeem Islam", 14, "MID"],
]);
const owlsSquad = squad(200, [
  ["Imran Kabir", 1, "GK"],
  ["Fahim Uddin", 5, "DEF"],
  ["Shakil Mia", 7, "FWD"],
  ["Jubayer Alam", 10, "MID"],
]);

const home: ConsoleTeam = {
  id: id(1),
  name: "Blue Birds United",
  shortName: "BBU",
  logoUrl: null,
  color: "#2460A8",
  squad: bbuSquad,
  lineup: lineup(bbuSquad, 4),
  sheetSaved: true,
  sheetPhotoUrl: null,
  hasPreviousSheet: true,
};
const away: ConsoleTeam = {
  id: id(2),
  name: "Night Owls FC",
  shortName: "NOFC",
  logoUrl: null,
  color: "#0B1020",
  squad: owlsSquad,
  lineup: lineup(owlsSquad, 4),
  sheetSaved: true,
  sheetPhotoUrl: null,
  hasPreviousSheet: false,
};

const LIVE: ConsoleMatch = {
  id: id(9),
  status: "live",
  startedAt: "2026-12-20T09:00:00.000Z",
  finishedAt: null,
  kickoffAt: "2026-12-20T09:00:00.000Z",
  venue: "School ground",
  roundLabel: "Semi-final 1",
  matchNo: 4,
  homeScore: 1,
  awayScore: 1,
  homePens: null,
  awayPens: null,
  winnerTeamId: null,
  stage: { name: "Knockouts", type: "knockout" },
  groupName: null,
  tournament: {
    id: id(8),
    name: "Alumni Cup 2026",
    status: "live",
    playersOnField: 4,
    squadSize: 6,
    matchMinutes: 30,
  },
  home,
  away,
  next: { label: "Final (match 5)", side: "home", started: false },
  events: [
    {
      id: id(301),
      teamId: home.id,
      type: "goal",
      personId: bbuSquad[3]!.personId,
      assistPersonId: bbuSquad[2]!.personId,
      minute: 7,
      createdAt: "2026-12-20T09:07:00.000Z",
    },
    {
      id: id(302),
      teamId: away.id,
      type: "yellow_card",
      personId: owlsSquad[1]!.personId,
      assistPersonId: null,
      minute: 15,
      createdAt: "2026-12-20T09:15:00.000Z",
    },
    {
      id: id(303),
      teamId: home.id,
      type: "own_goal",
      personId: bbuSquad[1]!.personId,
      assistPersonId: null,
      minute: 22,
      createdAt: "2026-12-20T09:22:00.000Z",
    },
  ],
  stats: {},
  awards: { motm: null, bestDefender: null },
};

const FINISHED: ConsoleMatch = {
  ...LIVE,
  status: "finished",
  homePens: 4,
  awayPens: 3,
  winnerTeamId: home.id,
  stats: { [bbuSquad[0]!.personId]: { saves: 5, cleanSheetOverride: null } },
  awards: { motm: bbuSquad[3]!.personId, bestDefender: owlsSquad[1]!.personId },
};

/** A sheet still being typed: one unknown number and one typed twice. */
const TYPING: ConsoleTeam = { ...away, lineup: [], sheetSaved: false };

const noop = () => {};

export function ConsoleHeaderSamples() {
  return (
    <div className="flex flex-col gap-4">
      <ConsoleHeader match={LIVE} offset={0} onOffsetChange={noop} backHref="/dev/design" />
      <ConsoleHeader
        match={{ ...LIVE, status: "scheduled", homeScore: 0, awayScore: 0, away: null }}
        offset={0}
        onOffsetChange={noop}
        backHref="/dev/design"
      />
      <ConsoleHeader match={FINISHED} offset={0} onOffsetChange={noop} backHref="/dev/design" />
      <div>
        <MatchClock startedAt={LIVE.startedAt} offset={2} onOffsetChange={noop} />
      </div>
    </div>
  );
}

export function JerseySheetSamples() {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <JerseySheetInput
        matchId={LIVE.id}
        team={home}
        side="home"
        playersOnField={4}
        squadSize={6}
        events={LIVE.events}
      />
      <JerseySheetInput
        matchId={LIVE.id}
        team={TYPING}
        side="away"
        playersOnField={4}
        squadSize={6}
        events={[]}
      />
    </div>
  );
}

export function EventPadSample() {
  return (
    <EventPad
      match={LIVE}
      home={home}
      away={away}
      offset={0}
      events={applyPending(LIVE.events, [])}
    />
  );
}

export function EventTimelineSample() {
  return <EventTimeline match={LIVE} editable />;
}

const entry = (n: number, fields: Partial<QueueEntry> & Pick<QueueEntry, "kind">): QueueEntry =>
  ({
    key: id(400 + n),
    matchId: LIVE.id,
    createdAt: `2026-12-20T09:3${n}:00.000Z`,
    attempts: 0,
    status: "pending",
    error: null,
    createdEventId: null,
    savedAt: null,
    ...fields,
  }) as QueueEntry;

/** Queued writes (step 3.5): a goal waiting to save, a refused card, a delete waiting to save. */
const QUEUED = applyPending(LIVE.events, [
  entry(1, {
    kind: "record_event",
    teamId: away.id,
    event: { type: "goal", personId: owlsSquad[2]!.personId, assistPersonId: null, minute: 26 },
  }),
  entry(2, {
    kind: "record_event",
    teamId: home.id,
    status: "failed",
    attempts: 1,
    error: "The match isn't live.",
    event: { type: "red_card", personId: bbuSquad[1]!.personId, assistPersonId: null, minute: 28 },
  }),
  entry(3, { kind: "delete_event", eventId: id(302) }),
]);

export function QueuedTimelineSample() {
  return <EventTimeline match={LIVE} editable events={QUEUED} />;
}

export function SaveStatusSamples() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <SaveStatus state={{ kind: "saving" }} />
        <SaveStatus state={{ kind: "saved" }} />
        <SaveStatus state={{ kind: "pending", count: 3 }} onSendNow={noop} />
        <SaveStatus state={{ kind: "failed", count: 1 }} onRetry={noop} />
      </div>
      <OfflineBar visible />
    </div>
  );
}

export function FullTimeSample() {
  return <FullTimeChecklist match={LIVE} onBack={noop} />;
}

export function FinishedSample() {
  return <FinishedSummary match={FINISHED} />;
}
