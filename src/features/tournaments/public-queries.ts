import "server-only";

import {
  MATCH_CARD_SELECT,
  toMatchCard,
  type MatchCardData,
  type MatchCardRow,
  type MatchTeam,
} from "@/features/matches/public-queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { StageType, TournamentStatus } from "@/lib/validations/tournament";

import { tournamentMediaUrl } from "./queries";

// Public tournament reads (appflow.md 1 /tournaments, /tournaments/[slug]; design.md 11.1;
// step 3.6). RLS hides drafts from visitors (schema.md 7); admins can read them, so drafts are
// also left out here and a draft's slug is a 404 for everyone.

export const PUBLIC_TOURNAMENTS_LIMIT = 100;

export type PublicTournamentSummary = {
  id: string;
  name: string;
  slug: string;
  seasonYear: number;
  status: Exclude<TournamentStatus, "draft">;
  startDate: string | null;
  endDate: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  teamCount: number;
};

type SummaryRow = {
  id: string;
  name: string;
  slug: string;
  season_year: number;
  status: TournamentStatus;
  start_date: string | null;
  end_date: string | null;
  logo_path: string | null;
  banner_path: string | null;
  tournament_teams: { count: number }[];
};

const SUMMARY_SELECT =
  "id, name, slug, season_year, status, start_date, end_date, logo_path, banner_path, tournament_teams(count)";

function toSummary(row: SummaryRow): PublicTournamentSummary | null {
  if (row.status === "draft") return null;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    seasonYear: row.season_year,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    logoUrl: tournamentMediaUrl(row.logo_path),
    bannerUrl: tournamentMediaUrl(row.banner_path),
    teamCount: row.tournament_teams[0]?.count ?? 0,
  };
}

const summaries = (rows: SummaryRow[] | null) =>
  (rows ?? []).flatMap((row) => {
    const summary = toSummary(row);
    return summary ? [summary] : [];
  });

/** Every published tournament, newest season first (the /tournaments segments filter it). */
export async function listPublicTournaments(): Promise<PublicTournamentSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select(SUMMARY_SELECT)
    .neq("status", "draft")
    .order("season_year", { ascending: false })
    .order("start_date", { ascending: false, nullsFirst: false })
    .order("name")
    .limit(PUBLIC_TOURNAMENTS_LIMIT)
    .returns<SummaryRow[]>();
  if (error) throw new Error(`Couldn't load the tournaments: ${error.message}`);
  return summaries(data);
}

/** Live tournaments for the home banner (appflow.md 11, prd.md D1), soonest started first. */
export async function getLiveTournaments(): Promise<PublicTournamentSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .select(SUMMARY_SELECT)
    .eq("status", "live")
    .order("start_date", { nullsFirst: false })
    .returns<SummaryRow[]>();
  if (error) throw new Error(`Couldn't load the tournaments: ${error.message}`);
  return summaries(data);
}

export type PublicGroup = { id: string; name: string; teams: MatchTeam[] };

export type PublicStage = {
  id: string;
  name: string;
  type: StageType;
  orderNo: number;
  groups: PublicGroup[];
};

export type TournamentAward = {
  award: string;
  label: string;
  personId: string;
  fullName: string;
  note: string | null;
};

export type PublicTournament = PublicTournamentSummary & {
  playersOnField: number;
  squadSize: number;
  matchMinutes: number;
  points: { win: number; draw: number; loss: number };
  /** The tournament's tiebreaker order (schema.md 4.3), as stored; only explained, never applied. */
  tiebreakers: unknown;
  stages: PublicStage[];
  /** Entered teams, by name. */
  teams: MatchTeam[];
  matches: MatchCardData[];
  /** Knockout links by match id: where each winner goes (the bracket, step 4.3). */
  nextMatches: Record<string, { matchId: string; side: "home" | "away" }>;
  awards: TournamentAward[];
};

type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  primary_color: string;
} | null;

const toTeam = (row: NonNullable<TeamRow>): MatchTeam => ({
  id: row.id,
  name: row.name,
  shortName: row.short_name,
  logoUrl: teamImageUrl("team-logos", row.logo_path),
  color: row.primary_color,
});

/** "best_goalkeeper" → "Best goalkeeper". */
export function awardLabel(award: string): string {
  const words = award.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const TEAM = "id, name, short_name, logo_path, primary_color";

/** The tournament page's data, or null for an unknown slug or a draft. */
export async function getPublicTournament(slug: string): Promise<PublicTournament | null> {
  if (!/^[a-z0-9-]{2,80}$/.test(slug)) return null;
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("tournaments")
    .select(
      `${SUMMARY_SELECT}, players_on_field, squad_size, match_minutes, points_win, points_draw, points_loss, tiebreakers`,
    )
    .eq("slug", slug)
    .neq("status", "draft")
    .returns<
      (SummaryRow & {
        players_on_field: number;
        squad_size: number;
        match_minutes: number;
        points_win: number;
        points_draw: number;
        points_loss: number;
        tiebreakers: unknown;
      })[]
    >()
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the tournament: ${error.message}`);
  const summary = row ? toSummary(row) : null;
  if (!row || !summary) return null;

  const [entries, stages, matches, awards] = await Promise.all([
    supabase
      .from("tournament_teams")
      .select(`team:teams(${TEAM})`)
      .eq("tournament_id", row.id)
      .returns<{ team: TeamRow }[]>(),
    supabase
      .from("stages")
      .select(`id, name, type, order_no, groups(id, name, group_teams(team:teams(${TEAM})))`)
      .eq("tournament_id", row.id)
      .order("order_no")
      .returns<
        {
          id: string;
          name: string;
          type: StageType;
          order_no: number;
          groups: { id: string; name: string; group_teams: { team: TeamRow }[] }[];
        }[]
      >(),
    supabase
      .from("matches")
      .select(`${MATCH_CARD_SELECT}, next_match_id, next_match_side`)
      .eq("tournament_id", row.id)
      .order("kickoff_at", { nullsFirst: false })
      .returns<
        (MatchCardRow & {
          next_match_id: string | null;
          next_match_side: "home" | "away" | null;
        })[]
      >(),
    supabase
      .from("tournament_awards")
      .select("award, person_id, note, person:people(full_name)")
      .eq("tournament_id", row.id)
      .returns<
        {
          award: string;
          person_id: string;
          note: string | null;
          person: { full_name: string } | null;
        }[]
      >(),
  ]);
  for (const result of [entries, stages, matches, awards]) {
    if (result.error) throw new Error(`Couldn't load the tournament: ${result.error.message}`);
  }

  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  return {
    ...summary,
    playersOnField: row.players_on_field,
    squadSize: row.squad_size,
    matchMinutes: row.match_minutes,
    points: { win: row.points_win, draw: row.points_draw, loss: row.points_loss },
    tiebreakers: row.tiebreakers,
    stages: (stages.data ?? []).map((stage) => ({
      id: stage.id,
      name: stage.name,
      type: stage.type,
      orderNo: stage.order_no,
      groups: [...stage.groups].sort(byName).map((group) => ({
        id: group.id,
        name: group.name,
        teams: group.group_teams
          .flatMap((entry) => (entry.team ? [toTeam(entry.team)] : []))
          .sort(byName),
      })),
    })),
    teams: (entries.data ?? [])
      .flatMap((entry) => (entry.team ? [toTeam(entry.team)] : []))
      .sort(byName),
    matches: (matches.data ?? []).flatMap((match) => {
      const card = toMatchCard(match);
      return card ? [card] : [];
    }),
    nextMatches: Object.fromEntries(
      (matches.data ?? []).flatMap((match) =>
        match.next_match_id && match.next_match_side
          ? [[match.id, { matchId: match.next_match_id, side: match.next_match_side }]]
          : [],
      ),
    ),
    awards: (awards.data ?? [])
      .map((award) => ({
        award: award.award,
        label: awardLabel(award.award),
        personId: award.person_id,
        fullName: award.person?.full_name ?? "Player",
        note: award.note,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export type StandingsRow = {
  groupId: string;
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  /** Shared by teams still level after every tiebreaker (1, 2, 2, 4). */
  rank: number;
};

/**
 * Every group table of a tournament (prd.md R6; schema.md 5 `v_standings`; step 4.3), by group,
 * each in the database's order (`sort_order`). Ranking and every tiebreaker, head-to-head
 * included, happen in the database; the app never re-sorts.
 */
export async function getStandings(tournamentId: string): Promise<Map<string, StandingsRow[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("v_standings")
    .select(
      "group_id, team_id, played, won, drawn, lost, goals_for, goals_against, goal_diff, points, rank, sort_order",
    )
    .eq("tournament_id", tournamentId)
    .order("group_id")
    .order("sort_order");
  if (error) throw new Error(`Couldn't load the standings: ${error.message}`);
  const groups = new Map<string, StandingsRow[]>();
  for (const row of data ?? []) {
    if (!row.team_id) continue;
    const list = groups.get(row.group_id) ?? [];
    list.push({
      groupId: row.group_id,
      teamId: row.team_id,
      played: row.played ?? 0,
      won: row.won ?? 0,
      drawn: row.drawn ?? 0,
      lost: row.lost ?? 0,
      goalsFor: row.goals_for ?? 0,
      goalsAgainst: row.goals_against ?? 0,
      goalDiff: row.goal_diff ?? 0,
      points: row.points ?? 0,
      rank: row.rank ?? list.length + 1,
    });
    groups.set(row.group_id, list);
  }
  return groups;
}
