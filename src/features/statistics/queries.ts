import "server-only";

import {
  MATCH_CARD_SELECT,
  toMatchCard,
  type MatchCardData,
  type MatchCardRow,
  type MatchTeam,
} from "@/features/matches/public-queries";
import { createClient } from "@/lib/supabase/server";
import {
  TOURNAMENT_AWARDS,
  tournamentAwardLabel,
  type TournamentAward,
} from "@/lib/validations/tournament";

import {
  recordOf,
  resultOf,
  toStatTotals,
  type MatchContribution,
  type Result,
  type StatTotals,
} from "./stats-format";

// Player stats reads for the profile (prd.md 5.2 P2–P4; appflow.md 9; step 4.2). Everything comes
// from the 4.1 views (schema.md 5): only finished matches count, and the views apply the reader's
// RLS. Matches are read through MATCH_CARD_SELECT, which leaves drafts out, so the page looks the
// same for everyone.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RECENT_MATCHES = 10;
export const FORM_LENGTH = 5;

export type TournamentStatLine = {
  tournament: { id: string; name: string; slug: string; seasonYear: number };
  totals: StatTotals;
};

export type RecentMatch = {
  match: MatchCardData;
  /** The player's team that day, and its opponent. */
  team: MatchTeam | null;
  opponent: MatchTeam | null;
  goalsFor: number;
  goalsAgainst: number;
  /** Normal time (a shootout win is a D; decided 2026-12-07). */
  result: Result;
  ownPens: number | null;
  otherPens: number | null;
  contribution: MatchContribution;
};

export type PlayerStats = {
  career: StatTotals | null;
  tournaments: TournamentStatLine[];
  recent: RecentMatch[];
  /** The last FORM_LENGTH results, latest first. */
  form: Result[];
};

const EMPTY: PlayerStats = { career: null, tournaments: [], recent: [], form: [] };

/** Career totals, per-tournament totals and recent matches for one player. */
export async function getPlayerStats(personId: string): Promise<PlayerStats> {
  if (!UUID.test(personId)) return EMPTY;
  const supabase = await createClient();

  const [career, perTournament, lines] = await Promise.all([
    supabase.from("v_player_career_stats").select("*").eq("person_id", personId).maybeSingle(),
    supabase.from("v_player_tournament_stats").select("*").eq("person_id", personId),
    supabase
      .from("v_player_match_stats")
      .select("*")
      .eq("person_id", personId)
      .order("finished_at", { ascending: false })
      .limit(RECENT_MATCHES),
  ]);
  for (const result of [career, perTournament, lines]) {
    if (result.error) throw new Error(`Couldn't load the player's stats: ${result.error.message}`);
  }
  if (!career.data) return EMPTY;

  const tournamentIds = [...new Set((perTournament.data ?? []).map((row) => row.tournament_id))];
  const matchIds = (lines.data ?? []).map((row) => row.match_id);
  const [tournaments, matches] = await Promise.all([
    tournamentIds.length
      ? supabase
          .from("tournaments")
          .select("id, name, slug, season_year, start_date")
          .in("id", tournamentIds)
          .neq("status", "draft")
      : Promise.resolve({ data: [], error: null }),
    matchIds.length
      ? supabase
          .from("matches")
          .select(MATCH_CARD_SELECT)
          .in("id", matchIds)
          .neq("tournament.status", "draft")
          .returns<MatchCardRow[]>()
      : Promise.resolve({ data: [] as MatchCardRow[], error: null }),
  ]);
  if (tournaments.error) {
    throw new Error(`Couldn't load the player's tournaments: ${tournaments.error.message}`);
  }
  if (matches.error)
    throw new Error(`Couldn't load the player's matches: ${matches.error.message}`);

  const tournamentById = new Map((tournaments.data ?? []).map((t) => [t.id, t]));
  const tournamentLines = (perTournament.data ?? [])
    .flatMap((row) => {
      const t = tournamentById.get(row.tournament_id);
      if (!t) return [];
      return [
        {
          tournament: { id: t.id, name: t.name, slug: t.slug, seasonYear: t.season_year },
          totals: toStatTotals(row),
          startDate: t.start_date ?? "",
        },
      ];
    })
    .sort(
      (a, b) =>
        b.tournament.seasonYear - a.tournament.seasonYear || b.startDate.localeCompare(a.startDate),
    )
    .map(({ tournament, totals }) => ({ tournament, totals }));

  const cardById = new Map(
    (matches.data ?? []).flatMap((row) => {
      const card = toMatchCard(row);
      return card ? [[card.id, card] as const] : [];
    }),
  );
  const recent = (lines.data ?? []).flatMap((row): RecentMatch[] => {
    const match = cardById.get(row.match_id);
    if (!match) return [];
    const home = match.home?.id === row.team_id;
    const goalsFor = row.goals_for ?? 0;
    const goalsAgainst = row.goals_against ?? 0;
    return [
      {
        match,
        team: home ? match.home : match.away,
        opponent: home ? match.away : match.home,
        goalsFor,
        goalsAgainst,
        result: resultOf(goalsFor, goalsAgainst),
        ownPens: home ? match.homePens : match.awayPens,
        otherPens: home ? match.awayPens : match.homePens,
        contribution: {
          isStarter: row.is_starter,
          goals: row.goals ?? 0,
          assists: row.assists ?? 0,
          ownGoals: row.own_goals ?? 0,
          yellows: row.yellows ?? 0,
          reds: row.reds ?? 0,
          saves: row.saves ?? 0,
          cleanSheet: row.clean_sheet ?? false,
          motm: row.motm ?? false,
          bestDefender: row.best_defender ?? false,
        },
      },
    ];
  });

  return {
    career: toStatTotals(career.data),
    tournaments: tournamentLines,
    recent,
    form: recent.slice(0, FORM_LENGTH).map((m) => m.result),
  };
}

// ---------------------------------------------------------------------------
// Team page Record (prd.md T9; appflow.md 10; step 4.2)
// ---------------------------------------------------------------------------

export const TEAM_RECENT_RESULTS = 5;

export type TeamRecord = {
  /** Published tournaments the team entered. */
  tournaments: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  /** The last TEAM_RECENT_RESULTS results, latest first. */
  form: Result[];
  recent: MatchCardData[];
};

/** Played · W · D · L over every finished match (normal time), the form and the last results. */
export async function getTeamRecord(teamId: string): Promise<TeamRecord | null> {
  if (!UUID.test(teamId)) return null;
  const supabase = await createClient();
  const [entries, finished] = await Promise.all([
    supabase
      .from("tournament_teams")
      .select("tournament_id, tournament:tournaments!inner(status)")
      .eq("team_id", teamId)
      .neq("tournament.status", "draft"),
    supabase
      .from("matches")
      .select(MATCH_CARD_SELECT)
      .eq("status", "finished")
      .or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`)
      .neq("tournament.status", "draft")
      .order("finished_at", { ascending: false })
      .returns<MatchCardRow[]>(),
  ]);
  if (entries.error)
    throw new Error(`Couldn't load the team's tournaments: ${entries.error.message}`);
  if (finished.error)
    throw new Error(`Couldn't load the team's results: ${finished.error.message}`);

  const cards = (finished.data ?? []).flatMap((row) => {
    const card = toMatchCard(row);
    return card ? [card] : [];
  });
  const results = cards.map((m) =>
    m.home?.id === teamId ? resultOf(m.homeScore, m.awayScore) : resultOf(m.awayScore, m.homeScore),
  );
  return {
    tournaments: (entries.data ?? []).length,
    ...recordOf(results),
    form: results.slice(0, TEAM_RECENT_RESULTS),
    recent: cards.slice(0, TEAM_RECENT_RESULTS),
  };
}

// ---------------------------------------------------------------------------------------------
// End-of-tournament awards on the profile (step 5.3, appflow.md 9): completed tournaments only,
// as on the tournament Overview; newest season first.

export type PlayerAward = {
  award: string;
  label: string;
  note: string | null;
  tournament: { name: string; slug: string; seasonYear: number };
};

export async function getPlayerAwards(personId: string): Promise<PlayerAward[]> {
  if (!UUID.test(personId)) return []; // the page shows its 404 for a junk id
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournament_awards")
    .select("award, note, tournament:tournaments!inner(name, slug, season_year, status)")
    .eq("person_id", personId)
    .eq("tournament.status", "completed")
    .returns<
      {
        award: string;
        note: string | null;
        tournament: { name: string; slug: string; season_year: number; status: string };
      }[]
    >();
  if (error) throw new Error(`Couldn't load the awards: ${error.message}`);
  return data
    .map((row) => ({
      award: row.award,
      label: tournamentAwardLabel(row.award),
      note: row.note,
      tournament: {
        name: row.tournament.name,
        slug: row.tournament.slug,
        seasonYear: row.tournament.season_year,
      },
    }))
    .sort(
      (a, b) =>
        b.tournament.seasonYear - a.tournament.seasonYear ||
        a.tournament.name.localeCompare(b.tournament.name) ||
        TOURNAMENT_AWARDS.indexOf(a.award as TournamentAward) -
          TOURNAMENT_AWARDS.indexOf(b.award as TournamentAward),
    );
}
