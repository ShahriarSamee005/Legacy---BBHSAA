import "server-only";

import type { MatchTeam } from "@/features/matches/public-queries";
import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";

import type { LeaderboardCategory } from "./categories";

// Leaderboard reads (prd.md R8, D3; schema.md 5 `v_leaderboards`; appflow.md 11; step 4.3). Ranks
// and order come from the view (`rank`, `sort_order`); the app takes the top rows only. Public:
// the view is security_invoker, so drafts and deleted people never show.

export const LEADERBOARD_LIMIT = 10;
export const HOME_TOP_SCORERS = 5;

export type LeaderboardEntry = {
  personId: string;
  fullName: string;
  photoUrl: string | null;
  team: MatchTeam | null;
  value: number;
  /** Equal values share it. */
  rank: number;
};

/** The top `limit` of one category in one tournament, in the view's order. */
export async function getLeaderboard(
  tournamentId: string,
  category: LeaderboardCategory,
  limit = LEADERBOARD_LIMIT,
): Promise<LeaderboardEntry[]> {
  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("v_leaderboards")
    .select("person_id, team_id, value, rank, sort_order")
    .eq("tournament_id", tournamentId)
    .eq("category", category)
    .lte("sort_order", limit)
    .order("sort_order");
  if (error) throw new Error(`Couldn't load the leaderboard: ${error.message}`);
  if (!rows?.length) return [];

  const personIds = [...new Set(rows.map((row) => row.person_id))];
  const teamIds = [...new Set(rows.flatMap((row) => (row.team_id ? [row.team_id] : [])))];
  const [people, teams] = await Promise.all([
    supabase.from("people").select("id, full_name, photo_path").in("id", personIds),
    teamIds.length
      ? supabase
          .from("teams")
          .select("id, name, short_name, logo_path, primary_color")
          .in("id", teamIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  for (const result of [people, teams]) {
    if (result.error) throw new Error(`Couldn't load the leaderboard: ${result.error.message}`);
  }
  const personById = new Map((people.data ?? []).map((person) => [person.id, person]));
  const teamById = new Map(
    (teams.data ?? []).map((team) => [
      team.id,
      {
        id: team.id,
        name: team.name,
        shortName: team.short_name,
        logoUrl: teamImageUrl("team-logos", team.logo_path),
        color: team.primary_color,
      } satisfies MatchTeam,
    ]),
  );

  return rows.flatMap((row) => {
    const person = personById.get(row.person_id);
    if (!person) return [];
    return [
      {
        personId: row.person_id,
        fullName: person.full_name,
        photoUrl: avatarUrl(person.photo_path),
        team: (row.team_id && teamById.get(row.team_id)) || null,
        value: row.value ?? 0,
        rank: row.rank ?? row.sort_order ?? 0,
      },
    ];
  });
}

export type TopScorersTournament = { id: string; name: string; slug: string; seasonYear: number };

type LatestFinishedRow = {
  tournament: {
    id: string;
    name: string;
    slug: string;
    season_year: number;
    status: string;
  } | null;
};

/**
 * The tournament for the home page's Top scorers (appflow.md 11 "the current or last
 * tournament"; decided 2026-12-07, step 4.3): the live tournament with the most recent finished
 * match; else the completed tournament with the most recent finished match; else none.
 */
export async function getTopScorersTournament(): Promise<TopScorersTournament | null> {
  const supabase = await createClient();
  for (const status of ["live", "completed"] as const) {
    const { data, error } = await supabase
      .from("matches")
      .select("tournament:tournaments!inner(id, name, slug, season_year, status)")
      .eq("status", "finished")
      .eq("tournament.status", status)
      .order("finished_at", { ascending: false, nullsFirst: false })
      .limit(1)
      .returns<LatestFinishedRow[]>();
    if (error) throw new Error(`Couldn't load the top scorers: ${error.message}`);
    const tournament = data?.[0]?.tournament;
    if (tournament) {
      return {
        id: tournament.id,
        name: tournament.name,
        slug: tournament.slug,
        seasonYear: tournament.season_year,
      };
    }
  }
  return null;
}
