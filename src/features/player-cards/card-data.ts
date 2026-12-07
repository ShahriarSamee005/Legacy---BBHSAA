import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { toStatTotals } from "@/features/statistics/stats-format";
import { createClient } from "@/lib/supabase/server";

import { savedCardPhoto } from "./card-crop";
import type { CardCareer } from "./card-stats";
import type { CardPhoto } from "./player-card";
import type { Position } from "@/lib/validations/profile";

// What a card needs beyond name, team and position (design.md 8, 10.3; prd.md P5, 6.4; step 4.4):
// the cached rating (football_ratings; no row or a null rating = "NEW"), career totals
// (v_player_career_stats; no row = the zeros placeholder) and the card photo. One read per kind
// for many people, so squads and leaderboards don't query per card. Stats come from the 4.1 views
// and tables, which only count finished matches.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CardNumbers = {
  rating: number | null;
  career: CardCareer | null;
  photo: CardPhoto | null;
  /** From the football profile and person, for cards built from lists that lack them. */
  position: Position | null;
  batchYear: number | null;
};

export const NO_NUMBERS: CardNumbers = {
  rating: null,
  career: null,
  photo: null,
  position: null,
  batchYear: null,
};

type PhotoRow = {
  person_id: string;
  position: Position;
  card_cutout_path: string | null;
  card_photo_mode: "cutout" | "original";
  card_crop: unknown;
  people: { photo_path: string | null; batch_year: number | null } | null;
};

/** Rating, career totals and card photo per person; people with none are left out (NO_NUMBERS). */
export async function getCardNumbers(
  personIds: readonly string[],
): Promise<Map<string, CardNumbers>> {
  const ids = [...new Set(personIds.filter((id) => UUID.test(id)))];
  const numbers = new Map<string, CardNumbers>();
  if (ids.length === 0) return numbers;

  const supabase = await createClient();
  const [careers, ratings, photos] = await Promise.all([
    supabase.from("v_player_career_stats").select("*").in("person_id", ids),
    supabase.from("football_ratings").select("person_id, rating").in("person_id", ids),
    supabase
      .from("football_profiles")
      .select(
        "person_id, position, card_cutout_path, card_photo_mode, card_crop, people!inner(photo_path, batch_year)",
      )
      .in("person_id", ids)
      .returns<PhotoRow[]>(),
  ]);
  if (careers.error) throw new Error(`Couldn't load the card stats: ${careers.error.message}`);
  if (ratings.error) throw new Error(`Couldn't load the ratings: ${ratings.error.message}`);
  if (photos.error) throw new Error(`Couldn't load the card photos: ${photos.error.message}`);

  const update = (id: string, change: Partial<CardNumbers>) =>
    numbers.set(id, { ...(numbers.get(id) ?? NO_NUMBERS), ...change });
  for (const row of careers.data ?? []) {
    update(row.person_id, { career: { ...toStatTotals(row), wins: row.wins ?? 0 } });
  }
  for (const row of ratings.data ?? []) update(row.person_id, { rating: row.rating });
  for (const row of photos.data ?? []) {
    const photo = savedCardPhoto({
      originalUrl: avatarUrl(row.people?.photo_path ?? null),
      cutoutUrl: avatarUrl(row.card_cutout_path),
      mode: row.card_photo_mode,
      crop: row.card_crop,
    });
    update(row.person_id, {
      photo,
      position: row.position,
      batchYear: row.people?.batch_year ?? null,
    });
  }
  return numbers;
}

/** One person's card numbers. */
export async function getCardNumbersFor(personId: string): Promise<CardNumbers> {
  return (await getCardNumbers([personId])).get(personId) ?? NO_NUMBERS;
}
