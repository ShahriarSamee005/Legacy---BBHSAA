import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { EventType } from "@/lib/validations/match";
import type { Position } from "@/lib/validations/profile";
import type { StageType, TournamentStatus } from "@/lib/validations/tournament";

import type { MatchStatus } from "./queries";

// Public match reads (appflow.md 1, 11; design.md 10.5, 11.1; step 3.6). No login: RLS shows
// matches of published tournaments only, and their lineups, events and awards with them
// (schema.md 7). Admins may read drafts, so these reads also leave drafts out: public pages look
// the same for everyone. Only public columns are selected; nothing here reads phone numbers or
// sheets.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type MatchTeam = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
};

/** One fixture or result as a MatchCard shows it. */
export type MatchCardData = {
  id: string;
  status: MatchStatus;
  kickoffAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  homeScore: number;
  awayScore: number;
  homePens: number | null;
  awayPens: number | null;
  winnerTeamId: string | null;
  roundLabel: string | null;
  roundNo: number | null;
  matchNo: number | null;
  venue: string | null;
  stage: { id: string; name: string; type: StageType; orderNo: number };
  group: { id: string; name: string } | null;
  tournament: { name: string; slug: string };
  home: MatchTeam | null;
  away: MatchTeam | null;
};

type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  primary_color: string;
} | null;

export type MatchCardRow = {
  id: string;
  status: MatchStatus;
  kickoff_at: string | null;
  started_at: string | null;
  finished_at: string | null;
  home_score: number;
  away_score: number;
  home_pens: number | null;
  away_pens: number | null;
  winner_team_id: string | null;
  round_label: string | null;
  round_no: number | null;
  match_no: number | null;
  venue: string | null;
  stage: { id: string; name: string; type: StageType; order_no: number } | null;
  group: { id: string; name: string } | null;
  tournament: { name: string; slug: string; status: TournamentStatus } | null;
  home: TeamRow;
  away: TeamRow;
};

const TEAM = "id, name, short_name, logo_path, primary_color";

/** The columns a MatchCard needs, with its teams, stage, group and tournament. */
export const MATCH_CARD_SELECT = `id, status, kickoff_at, started_at, finished_at, home_score, away_score, home_pens, away_pens, winner_team_id, round_label, round_no, match_no, venue, stage:stages(id, name, type, order_no), group:groups(id, name), tournament:tournaments!inner(name, slug, status), home:teams!matches_home_team_id_fkey(${TEAM}), away:teams!matches_away_team_id_fkey(${TEAM})`;

function toTeam(row: TeamRow): MatchTeam | null {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    color: row.primary_color,
  };
}

export function toMatchCard(row: MatchCardRow): MatchCardData | null {
  if (!row.stage || !row.tournament || row.tournament.status === "draft") return null;
  return {
    id: row.id,
    status: row.status,
    kickoffAt: row.kickoff_at,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    homeScore: row.home_score,
    awayScore: row.away_score,
    homePens: row.home_pens,
    awayPens: row.away_pens,
    winnerTeamId: row.winner_team_id,
    roundLabel: row.round_label,
    roundNo: row.round_no,
    matchNo: row.match_no,
    venue: row.venue,
    stage: {
      id: row.stage.id,
      name: row.stage.name,
      type: row.stage.type,
      orderNo: row.stage.order_no,
    },
    group: row.group,
    tournament: { name: row.tournament.name, slug: row.tournament.slug },
    home: toTeam(row.home),
    away: toTeam(row.away),
  };
}

const cards = (rows: MatchCardRow[] | null) =>
  (rows ?? []).flatMap((row) => {
    const card = toMatchCard(row);
    return card ? [card] : [];
  });

export const HOME_UPCOMING = 5;
export const HOME_RESULTS = 5;

export type HomeMatches = {
  live: MatchCardData[];
  upcoming: MatchCardData[];
  recent: MatchCardData[];
};

/** Home dashboard (appflow.md 11): live now, the next 5 fixtures, the last 5 results. */
export async function getHomeMatches(): Promise<HomeMatches> {
  const supabase = await createClient();
  const [live, upcoming, recent] = await Promise.all([
    supabase
      .from("matches")
      .select(MATCH_CARD_SELECT)
      .eq("status", "live")
      .neq("tournament.status", "draft")
      .order("started_at")
      .returns<MatchCardRow[]>(),
    supabase
      .from("matches")
      .select(MATCH_CARD_SELECT)
      .eq("status", "scheduled")
      .neq("tournament.status", "draft")
      .not("kickoff_at", "is", null)
      .order("kickoff_at")
      .limit(HOME_UPCOMING)
      .returns<MatchCardRow[]>(),
    supabase
      .from("matches")
      .select(MATCH_CARD_SELECT)
      .eq("status", "finished")
      .neq("tournament.status", "draft")
      .order("finished_at", { ascending: false })
      .limit(HOME_RESULTS)
      .returns<MatchCardRow[]>(),
  ]);
  for (const result of [live, upcoming, recent]) {
    if (result.error) throw new Error(`Couldn't load the matches: ${result.error.message}`);
  }
  return { live: cards(live.data), upcoming: cards(upcoming.data), recent: cards(recent.data) };
}

export type PublicLineupLine = {
  personId: string;
  fullName: string;
  photoUrl: string | null;
  jerseyNumber: number | null;
  position: Position;
  isStarter: boolean;
  appeared: boolean;
};

export type PublicEvent = {
  id: string;
  teamId: string;
  type: EventType;
  personId: string;
  assistPersonId: string | null;
  minute: number | null;
  createdAt: string;
};

export type PublicMatch = MatchCardData & {
  tournament: {
    id: string;
    name: string;
    slug: string;
    status: TournamentStatus;
    matchMinutes: number;
  };
  /** Each team's sheet, in sheet order (empty until it's entered). */
  lineups: { home: PublicLineupLine[]; away: PublicLineupLine[] };
  events: PublicEvent[];
  awards: { motm: string | null; bestDefender: string | null };
  /** Where the winner goes (knockout link). */
  next: { id: string; label: string; side: "home" | "away" } | null;
};

/** The public match page's data, or null for an unknown id or a draft's match. */
export async function getPublicMatch(id: string): Promise<PublicMatch | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("matches")
    .select(
      `${MATCH_CARD_SELECT}, next_match_id, next_match_side, tournament_full:tournaments(id, name, slug, status, match_minutes)`,
    )
    .eq("id", id)
    .returns<
      (MatchCardRow & {
        next_match_id: string | null;
        next_match_side: "home" | "away" | null;
        tournament_full: {
          id: string;
          name: string;
          slug: string;
          status: TournamentStatus;
          match_minutes: number;
        } | null;
      })[]
    >()
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the match: ${error.message}`);
  const card = row ? toMatchCard(row) : null;
  if (!row || !card || !row.tournament_full) return null;

  const [lineups, events, awards, next] = await Promise.all([
    supabase
      .from("match_lineups")
      .select(
        "person_id, team_id, sheet_order, jersey_number, position, is_starter, appeared, person:people(full_name, photo_path)",
      )
      .eq("match_id", id)
      .order("sheet_order")
      .returns<
        {
          person_id: string;
          team_id: string;
          sheet_order: number;
          jersey_number: number | null;
          position: Position;
          is_starter: boolean;
          appeared: boolean;
          person: { full_name: string; photo_path: string | null } | null;
        }[]
      >(),
    supabase
      .from("match_events")
      .select("id, team_id, type, person_id, assist_person_id, minute, created_at")
      .eq("match_id", id)
      .order("created_at"),
    supabase.from("match_awards").select("type, person_id").eq("match_id", id),
    row.next_match_id
      ? supabase
          .from("matches")
          .select("id, round_label, round_no, match_no")
          .eq("id", row.next_match_id)
          .maybeSingle()
      : null,
  ]);
  for (const result of [lineups, events, awards, next]) {
    if (result?.error) throw new Error(`Couldn't load the match: ${result.error.message}`);
  }

  const lines = (teamId: string | undefined) =>
    (lineups.data ?? [])
      .filter((line) => line.team_id === teamId)
      .map((line) => ({
        personId: line.person_id,
        fullName: line.person?.full_name ?? "Player",
        photoUrl: avatarUrl(line.person?.photo_path ?? null),
        jerseyNumber: line.jersey_number,
        position: line.position,
        isStarter: line.is_starter,
        appeared: line.appeared,
      }));

  const nextRow = next?.data ?? null;
  return {
    ...card,
    tournament: {
      id: row.tournament_full.id,
      name: row.tournament_full.name,
      slug: row.tournament_full.slug,
      status: row.tournament_full.status,
      matchMinutes: row.tournament_full.match_minutes,
    },
    lineups: { home: lines(card.home?.id), away: lines(card.away?.id) },
    events: (events.data ?? []).map((event) => ({
      id: event.id,
      teamId: event.team_id,
      type: event.type,
      personId: event.person_id,
      assistPersonId: event.assist_person_id,
      minute: event.minute,
      createdAt: event.created_at,
    })),
    awards: {
      motm: (awards.data ?? []).find((award) => award.type === "motm")?.person_id ?? null,
      bestDefender:
        (awards.data ?? []).find((award) => award.type === "best_defender")?.person_id ?? null,
    },
    next:
      nextRow && row.next_match_side
        ? {
            id: nextRow.id,
            label:
              (nextRow.round_label ??
                (nextRow.round_no ? `Round ${nextRow.round_no}` : "Next match")) +
              (nextRow.match_no ? ` (match ${nextRow.match_no})` : ""),
            side: row.next_match_side,
          }
        : null,
  };
}
