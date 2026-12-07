import "server-only";

import { getCardNumbers } from "@/features/player-cards/card-data";
import { cardStatValues, type CardStatValues } from "@/features/player-cards/card-stats";
import type { CardPhoto } from "@/features/player-cards/player-card";
import {
  DEFAULT_RATING_WEIGHTS,
  type MatchLine,
  type RatingWeights,
  weightsFromJson,
} from "@/features/statistics/rating";
import { getPlayerTeams } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import { cardTeamProps } from "@/lib/utilities/player-teams";
import type { Position } from "@/lib/validations/profile";

// Reads for /admin/settings (design.md 11.4; schema.md 4.6; step 4.6): the stored rating weights
// and three real players for the live preview. Admin pages only (the admin layout checks).

export type RatingSettings = {
  weights: RatingWeights;
  updatedAt: string | null;
  /** The admin who last saved, by login name; null for the seeded weights. */
  updatedBy: string | null;
};

/** The football weights; the starting formula if the row is somehow unreadable. */
export async function getRatingSettings(): Promise<RatingSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("rating_config")
    .select("weights, updated_at, updated_by")
    .eq("sport", "football")
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the rating weights: ${error.message}`);
  let updatedBy: string | null = null;
  if (data?.updated_by) {
    const { data: account } = await supabase
      .from("accounts")
      .select("display_name, email")
      .eq("id", data.updated_by)
      .maybeSingle();
    updatedBy = account?.display_name ?? account?.email ?? null;
  }
  return {
    weights: weightsFromJson(data?.weights) ?? DEFAULT_RATING_WEIGHTS,
    updatedAt: data?.updated_at ?? null,
    updatedBy,
  };
}

/** One preview player: the static card's props, the stored rating and every match he played. */
export type PreviewPlayer = {
  personId: string;
  name: string;
  teamName: string | null;
  teamLogoUrl: string | null;
  teamShortName: string | null;
  teamColor: string | null;
  position: Position;
  batchYear: number | null;
  photo: CardPhoto | null;
  stats: CardStatValues | null;
  /** The rating stored now (null = NEW). */
  currentRating: number | null;
  lines: MatchLine[];
};

const DEFENSIVE: readonly Position[] = ["GK", "DEF"];

/**
 * Three real players with the most appearances: one goalkeeper or defender and one midfielder or
 * forward where possible, then the next most-capped (design.md 11.4, decided 2026-12-07).
 */
export async function getPreviewPlayers(): Promise<PreviewPlayer[]> {
  const supabase = await createClient();
  const { data: rated, error } = await supabase
    .from("football_ratings")
    .select("person_id, appearances, rating, people!inner(full_name)")
    .order("appearances", { ascending: false })
    .limit(30)
    .returns<
      {
        person_id: string;
        appearances: number;
        rating: number | null;
        people: { full_name: string };
      }[]
    >();
  if (error) throw new Error(`Couldn't load the rated players: ${error.message}`);
  if (!rated?.length) return [];

  const numbers = await getCardNumbers(rated.map((row) => row.person_id));
  const candidates = rated
    .map((row) => ({ ...row, card: numbers.get(row.person_id) }))
    .filter((row) => row.card?.position);
  const picked: typeof candidates = [];
  const take = (match: (row: (typeof candidates)[number]) => boolean) => {
    const row = candidates.find((c) => match(c) && !picked.includes(c));
    if (row) picked.push(row);
  };
  take((row) => DEFENSIVE.includes(row.card!.position!));
  take((row) => !DEFENSIVE.includes(row.card!.position!));
  while (picked.length < 3 && picked.length < candidates.length) take(() => true);

  const ids = picked.map((row) => row.person_id);
  const [{ data: matchRows, error: matchError }, teams] = await Promise.all([
    supabase.from("v_player_match_stats").select("*").in("person_id", ids),
    Promise.all(ids.map((id) => getPlayerTeams(id))),
  ]);
  if (matchError) throw new Error(`Couldn't load the players' matches: ${matchError.message}`);

  return picked.map((row, index): PreviewPlayer => {
    const card = row.card!;
    const position = card.position!;
    return {
      personId: row.person_id,
      name: row.people.full_name,
      ...cardTeamProps(teams[index].current),
      position,
      batchYear: card.batchYear,
      photo: card.photo,
      stats: cardStatValues(position, card.career),
      currentRating: row.rating,
      lines: (matchRows ?? [])
        .filter((line) => line.person_id === row.person_id)
        .map((line) => ({
          position: line.position,
          isStarter: line.is_starter,
          goals: line.goals ?? 0,
          assists: line.assists ?? 0,
          ownGoals: line.own_goals ?? 0,
          yellows: line.yellows ?? 0,
          reds: line.reds ?? 0,
          saves: line.saves ?? 0,
          cleanSheet: line.clean_sheet ?? false,
          motm: line.motm ?? false,
          bestDefender: line.best_defender ?? false,
        })),
    };
  });
}
