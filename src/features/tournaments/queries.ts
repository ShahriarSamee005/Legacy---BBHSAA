import "server-only";

import { teamImageUrl } from "@/features/teams/queries";
import { supabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type {
  MatchSide,
  StageType,
  TournamentSettingsValues,
  TournamentStatus,
} from "@/lib/validations/tournament";

// Builder reads (appflow.md 1 /admin/tournaments, 7; step 3.3). RLS lets admins read drafts;
// everyone else sees published tournaments only (schema.md 7).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function tournamentMediaUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  return `${supabaseEnv().url}/storage/v1/object/public/tournament-media/${path}`;
}

export type TournamentListItem = {
  id: string;
  name: string;
  slug: string;
  seasonYear: number;
  status: TournamentStatus;
  startDate: string | null;
  endDate: string | null;
  logoUrl: string | null;
  teamCount: number;
  fixtureCount: number;
};

type ListRow = {
  id: string;
  name: string;
  slug: string;
  season_year: number;
  status: TournamentStatus;
  start_date: string | null;
  end_date: string | null;
  logo_path: string | null;
  tournament_teams: { count: number }[];
  matches: { count: number }[];
};

export const ADMIN_TOURNAMENTS_LIMIT = 100;

/** /admin/tournaments: newest season first, then the latest made. */
export async function getAdminTournaments(
  status?: TournamentStatus,
): Promise<TournamentListItem[]> {
  const supabase = await createClient();
  let query = supabase
    .from("tournaments")
    .select(
      "id, name, slug, season_year, status, start_date, end_date, logo_path, tournament_teams(count), matches(count)",
    )
    .order("season_year", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(ADMIN_TOURNAMENTS_LIMIT);
  if (status) query = query.eq("status", status);

  const { data, error } = await query.returns<ListRow[]>();
  if (error) throw new Error(`Couldn't load tournaments: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    seasonYear: row.season_year,
    status: row.status,
    startDate: row.start_date,
    endDate: row.end_date,
    logoUrl: tournamentMediaUrl(row.logo_path),
    teamCount: row.tournament_teams[0]?.count ?? 0,
    fixtureCount: row.matches[0]?.count ?? 0,
  }));
}

export type BuilderTeam = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
};

export type BuilderGroup = { id: string; name: string; teamIds: string[] };

export type BuilderStage = {
  id: string;
  name: string;
  type: StageType;
  orderNo: number;
  groups: BuilderGroup[];
};

export type BuilderMatchStatus = "scheduled" | "live" | "finished" | "cancelled";

export type BuilderMatch = {
  id: string;
  stageId: string;
  groupId: string | null;
  roundLabel: string | null;
  roundNo: number | null;
  matchNo: number | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  kickoffAt: string | null;
  venue: string | null;
  status: BuilderMatchStatus;
  homeScore: number;
  awayScore: number;
  nextMatchId: string | null;
  nextMatchSide: MatchSide | null;
};

export type BuilderTournament = {
  id: string;
  name: string;
  slug: string;
  seasonYear: number;
  status: TournamentStatus;
  startDate: string | null;
  endDate: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  settings: TournamentSettingsValues;
  /** Teams entered, A–Z. */
  teams: BuilderTeam[];
  stages: BuilderStage[];
  matches: BuilderMatch[];
  /** Every active team, A–Z, for the Teams step. */
  activeTeams: BuilderTeam[];
  /** Draft only: what still stops publishing (empty = ready). */
  publishProblems: string[];
  /** A match has kicked off: players on field and squad size are locked (step 3.3). */
  hasStartedMatch: boolean;
};

type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  primary_color: string;
};

function toTeam(row: TeamRow): BuilderTeam {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    color: row.primary_color,
  };
}

const TEAM_COLUMNS = "id, name, short_name, logo_path, primary_color";

/** Everything the builder shows, or null for a missing id (a real 404 on the page). */
export async function getBuilderTournament(id: string): Promise<BuilderTournament | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();

  const [tournament, entries, stages, matches, activeTeams, problems] = await Promise.all([
    supabase
      .from("tournaments")
      .select(
        "id, name, slug, season_year, status, start_date, end_date, logo_path, banner_path, players_on_field, squad_size, match_minutes, points_win, points_draw, points_loss",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("tournament_teams")
      .select(`team:teams(${TEAM_COLUMNS})`)
      .eq("tournament_id", id)
      .returns<{ team: TeamRow | null }[]>(),
    supabase
      .from("stages")
      .select("id, name, type, order_no, groups(id, name, group_teams(team_id))")
      .eq("tournament_id", id)
      .order("order_no")
      .returns<
        {
          id: string;
          name: string;
          type: StageType;
          order_no: number;
          groups: { id: string; name: string; group_teams: { team_id: string }[] }[];
        }[]
      >(),
    supabase
      .from("matches")
      .select(
        "id, stage_id, group_id, round_label, round_no, match_no, home_team_id, away_team_id, kickoff_at, venue, status, home_score, away_score, next_match_id, next_match_side",
      )
      .eq("tournament_id", id)
      .order("round_no", { ascending: true, nullsFirst: true })
      .order("match_no", { ascending: true, nullsFirst: false })
      .order("kickoff_at", { ascending: true, nullsFirst: false })
      .order("created_at", { ascending: true }),
    supabase
      .from("teams")
      .select(TEAM_COLUMNS)
      .eq("status", "active")
      .order("name")
      .returns<TeamRow[]>(),
    supabase.rpc("tournament_publish_problems", { p_tournament_id: id }),
  ]);

  for (const result of [tournament, entries, stages, matches, activeTeams]) {
    if (result.error) throw new Error(`Couldn't load the tournament: ${result.error.message}`);
  }
  const row = tournament.data;
  if (!row) return null;

  const matchRows = matches.data ?? [];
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
    settings: {
      playersOnField: String(row.players_on_field),
      squadSize: String(row.squad_size),
      matchMinutes: String(row.match_minutes),
      pointsWin: String(row.points_win),
      pointsDraw: String(row.points_draw),
      pointsLoss: String(row.points_loss),
    },
    teams: (entries.data ?? [])
      .flatMap((entry) => (entry.team ? [toTeam(entry.team)] : []))
      .sort((a, b) => a.name.localeCompare(b.name)),
    stages: (stages.data ?? []).map((stage) => ({
      id: stage.id,
      name: stage.name,
      type: stage.type,
      orderNo: stage.order_no,
      groups: [...stage.groups]
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((group) => ({
          id: group.id,
          name: group.name,
          teamIds: group.group_teams.map((entry) => entry.team_id),
        })),
    })),
    matches: matchRows.map((match) => ({
      id: match.id,
      stageId: match.stage_id,
      groupId: match.group_id,
      roundLabel: match.round_label,
      roundNo: match.round_no,
      matchNo: match.match_no,
      homeTeamId: match.home_team_id,
      awayTeamId: match.away_team_id,
      kickoffAt: match.kickoff_at,
      venue: match.venue,
      status: match.status,
      homeScore: match.home_score,
      awayScore: match.away_score,
      nextMatchId: match.next_match_id,
      nextMatchSide: match.next_match_side,
    })),
    activeTeams: (activeTeams.data ?? []).map(toTeam),
    publishProblems: row.status === "draft" ? (problems.data ?? []) : [],
    hasStartedMatch: matchRows.some(
      (match) => match.status === "live" || match.status === "finished",
    ),
  };
}
