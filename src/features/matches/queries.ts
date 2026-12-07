import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { EventType, SquadPlayer } from "@/lib/validations/match";
import type { Position } from "@/lib/validations/profile";
import type { StageType, TournamentStatus } from "@/lib/validations/tournament";

import { SHEET_PHOTO_BUCKET } from "./sheet-photo";

// Match console reads (appflow.md 8; design.md 10.7, 11.4; step 3.4). Admins only (the page is
// behind the admin layout; RLS lets admins read everything, sheets included).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MatchStatus = "scheduled" | "live" | "finished" | "cancelled";

export type LineupLine = {
  personId: string;
  fullName: string;
  photoUrl: string | null;
  sheetOrder: number;
  jerseyNumber: number | null;
  position: Position;
  isStarter: boolean;
  appeared: boolean;
};

export type ConsoleTeam = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  /** Current squad, by jersey number (numberless players last). */
  squad: SquadPlayer[];
  /** The saved sheet for this match, in sheet order (empty before it's entered). */
  lineup: LineupLine[];
  sheetSaved: boolean;
  /** Signed URL of the sheet photo (private bucket), valid for an hour. */
  sheetPhotoUrl: string | null;
  /** The team has a finished match with a sheet, so "Same as last match" can work. */
  hasPreviousSheet: boolean;
};

export type ConsoleEvent = {
  id: string;
  teamId: string;
  type: EventType;
  personId: string;
  assistPersonId: string | null;
  minute: number | null;
  createdAt: string;
};

export type ConsoleMatch = {
  id: string;
  status: MatchStatus;
  startedAt: string | null;
  finishedAt: string | null;
  kickoffAt: string | null;
  venue: string | null;
  roundLabel: string | null;
  matchNo: number | null;
  homeScore: number;
  awayScore: number;
  homePens: number | null;
  awayPens: number | null;
  winnerTeamId: string | null;
  stage: { name: string; type: StageType };
  groupName: string | null;
  tournament: {
    id: string;
    name: string;
    status: TournamentStatus;
    playersOnField: number;
    squadSize: number;
    matchMinutes: number;
  };
  home: ConsoleTeam | null;
  away: ConsoleTeam | null;
  /** Where the winner goes (knockout link), and whether that match has left `scheduled`. */
  next: { label: string; side: "home" | "away"; started: boolean } | null;
  events: ConsoleEvent[];
  /** Full-time entries by person (saves, clean-sheet override). */
  stats: Record<string, { saves: number; cleanSheetOverride: boolean | null }>;
  awards: { motm: string | null; bestDefender: string | null };
};

type PersonEmbed = { full_name: string; photo_path: string | null } | null;

async function loadTeam(
  supabase: Awaited<ReturnType<typeof createClient>>,
  matchId: string,
  teamId: string,
): Promise<ConsoleTeam | null> {
  const [team, members, lineup, sheet, previous] = await Promise.all([
    supabase
      .from("teams")
      .select("id, name, short_name, logo_path, primary_color")
      .eq("id", teamId)
      .maybeSingle(),
    supabase
      .from("team_members")
      .select(
        "person_id, jersey_number, person:people(full_name, photo_path, football_profiles(position))",
      )
      .eq("team_id", teamId)
      .is("left_at", null)
      .returns<
        {
          person_id: string;
          jersey_number: number | null;
          person:
            | (NonNullable<PersonEmbed> & { football_profiles: { position: Position } | null })
            | null;
        }[]
      >(),
    supabase
      .from("match_lineups")
      .select(
        "person_id, sheet_order, jersey_number, position, is_starter, appeared, person:people(full_name, photo_path)",
      )
      .eq("match_id", matchId)
      .eq("team_id", teamId)
      .order("sheet_order")
      .returns<
        {
          person_id: string;
          sheet_order: number;
          jersey_number: number | null;
          position: Position;
          is_starter: boolean;
          appeared: boolean;
          person: PersonEmbed;
        }[]
      >(),
    supabase
      .from("match_team_sheets")
      .select("photo_path")
      .eq("match_id", matchId)
      .eq("team_id", teamId)
      .maybeSingle(),
    supabase
      .from("match_lineups")
      .select("match_id, matches!inner(status)")
      .eq("team_id", teamId)
      .neq("match_id", matchId)
      .eq("matches.status", "finished")
      .limit(1),
  ]);
  for (const result of [team, members, lineup, sheet, previous]) {
    if (result.error) throw new Error(`Couldn't load the match: ${result.error.message}`);
  }
  if (!team.data) return null;

  let sheetPhotoUrl: string | null = null;
  if (sheet.data?.photo_path) {
    const { data } = await supabase.storage
      .from(SHEET_PHOTO_BUCKET)
      .createSignedUrl(sheet.data.photo_path, 3600);
    sheetPhotoUrl = data?.signedUrl ?? null;
  }

  const squad: SquadPlayer[] = (members.data ?? [])
    .flatMap((member) =>
      member.person
        ? [
            {
              personId: member.person_id,
              fullName: member.person.full_name,
              jerseyNumber: member.jersey_number,
              position: member.person.football_profiles?.position ?? "MID",
              photoUrl: avatarUrl(member.person.photo_path),
            },
          ]
        : [],
    )
    .sort(
      (a, b) =>
        (a.jerseyNumber ?? 1000) - (b.jerseyNumber ?? 1000) || a.fullName.localeCompare(b.fullName),
    );

  return {
    id: team.data.id,
    name: team.data.name,
    shortName: team.data.short_name,
    logoUrl: teamImageUrl("team-logos", team.data.logo_path),
    color: team.data.primary_color,
    squad,
    lineup: (lineup.data ?? []).map((line) => ({
      personId: line.person_id,
      fullName: line.person?.full_name ?? "Player",
      photoUrl: avatarUrl(line.person?.photo_path ?? null),
      sheetOrder: line.sheet_order,
      jerseyNumber: line.jersey_number,
      position: line.position,
      isStarter: line.is_starter,
      appeared: line.appeared,
    })),
    sheetSaved: sheet.data !== null,
    sheetPhotoUrl,
    hasPreviousSheet: (previous.data ?? []).length > 0,
  };
}

/** Everything the console shows, or null for a missing id (a real 404 on the page). */
export async function getConsoleMatch(id: string): Promise<ConsoleMatch | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();

  const { data: match, error } = await supabase
    .from("matches")
    .select(
      "id, status, started_at, finished_at, kickoff_at, venue, round_label, match_no, home_score, away_score, home_pens, away_pens, winner_team_id, home_team_id, away_team_id, next_match_id, next_match_side, stage:stages(name, type), group:groups(name), tournament:tournaments(id, name, status, players_on_field, squad_size, match_minutes)",
    )
    .eq("id", id)
    .returns<
      {
        id: string;
        status: MatchStatus;
        started_at: string | null;
        finished_at: string | null;
        kickoff_at: string | null;
        venue: string | null;
        round_label: string | null;
        match_no: number | null;
        home_score: number;
        away_score: number;
        home_pens: number | null;
        away_pens: number | null;
        winner_team_id: string | null;
        home_team_id: string | null;
        away_team_id: string | null;
        next_match_id: string | null;
        next_match_side: "home" | "away" | null;
        stage: { name: string; type: StageType } | null;
        group: { name: string } | null;
        tournament: {
          id: string;
          name: string;
          status: TournamentStatus;
          players_on_field: number;
          squad_size: number;
          match_minutes: number;
        } | null;
      }[]
    >()
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the match: ${error.message}`);
  if (!match || !match.stage || !match.tournament) return null;

  const [home, away, events, stats, awards, next] = await Promise.all([
    match.home_team_id ? loadTeam(supabase, id, match.home_team_id) : null,
    match.away_team_id ? loadTeam(supabase, id, match.away_team_id) : null,
    supabase
      .from("match_events")
      .select("id, team_id, type, person_id, assist_person_id, minute, created_at")
      .eq("match_id", id)
      .order("created_at"),
    supabase
      .from("match_player_stats")
      .select("person_id, saves, clean_sheet_override")
      .eq("match_id", id),
    supabase.from("match_awards").select("type, person_id").eq("match_id", id),
    match.next_match_id
      ? supabase
          .from("matches")
          .select("round_label, round_no, match_no, status")
          .eq("id", match.next_match_id)
          .maybeSingle()
      : null,
  ]);
  for (const result of [events, stats, awards, next]) {
    if (result?.error) throw new Error(`Couldn't load the match: ${result.error.message}`);
  }

  const nextRow = next?.data ?? null;
  const nextLabel = nextRow
    ? (nextRow.round_label ?? (nextRow.round_no ? `Round ${nextRow.round_no}` : "Next match")) +
      (nextRow.match_no ? ` (match ${nextRow.match_no})` : "")
    : null;

  return {
    id: match.id,
    status: match.status,
    startedAt: match.started_at,
    finishedAt: match.finished_at,
    kickoffAt: match.kickoff_at,
    venue: match.venue,
    roundLabel: match.round_label,
    matchNo: match.match_no,
    homeScore: match.home_score,
    awayScore: match.away_score,
    homePens: match.home_pens,
    awayPens: match.away_pens,
    winnerTeamId: match.winner_team_id,
    stage: match.stage,
    groupName: match.group?.name ?? null,
    tournament: {
      id: match.tournament.id,
      name: match.tournament.name,
      status: match.tournament.status,
      playersOnField: match.tournament.players_on_field,
      squadSize: match.tournament.squad_size,
      matchMinutes: match.tournament.match_minutes,
    },
    home,
    away,
    next:
      nextRow && nextLabel && match.next_match_side
        ? { label: nextLabel, side: match.next_match_side, started: nextRow.status !== "scheduled" }
        : null,
    events: (events.data ?? []).map((event) => ({
      id: event.id,
      teamId: event.team_id,
      type: event.type,
      personId: event.person_id,
      assistPersonId: event.assist_person_id,
      minute: event.minute,
      createdAt: event.created_at,
    })),
    stats: Object.fromEntries(
      (stats.data ?? []).map((row) => [
        row.person_id,
        { saves: row.saves, cleanSheetOverride: row.clean_sheet_override },
      ]),
    ),
    awards: {
      motm: (awards.data ?? []).find((row) => row.type === "motm")?.person_id ?? null,
      bestDefender:
        (awards.data ?? []).find((row) => row.type === "best_defender")?.person_id ?? null,
    },
  };
}
