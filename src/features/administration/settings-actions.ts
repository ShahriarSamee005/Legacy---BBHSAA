"use server";

import { revalidatePath } from "next/cache";

import { parseWeightFields, type WeightErrors } from "@/features/statistics/rating";
import { createClient } from "@/lib/supabase/server";

// Saving the rating weights (/admin/settings; schema.md 4.6, 7; step 4.6). Admins update
// rating_config.weights directly (RLS lets only an active admin; the column grant allows only
// `weights`); the database checks the set again and its trigger recalculates every rating, bumps
// the cards whose rating changed and writes the audit entry. The action reports how many ratings
// moved.

export type SaveWeightsResult =
  { ok: true; changed: number } | { ok: false; error?: string; fieldErrors?: WeightErrors };

type RatingRow = { person_id: string; rating: number | null };

async function ratings(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data, error } = await supabase.from("football_ratings").select("person_id, rating");
  if (error) throw new Error(error.message);
  return new Map((data as RatingRow[]).map((row) => [row.person_id, row.rating]));
}

export async function saveRatingWeights(
  fields: Record<string, unknown>,
): Promise<SaveWeightsResult> {
  const parsed = parseWeightFields(fields);
  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };

  const supabase = await createClient();
  try {
    const before = await ratings(supabase);
    const { data, error } = await supabase
      .from("rating_config")
      .update({ weights: parsed.weights })
      .eq("sport", "football")
      .select("sport");
    if (error) {
      return {
        ok: false,
        error:
          error.code === "23514"
            ? "The database refused these weights. Check every field."
            : "Couldn't save the weights. Try again.",
      };
    }
    if (!data?.length) return { ok: false, error: "Only admins can change the weights." };

    const after = await ratings(supabase);
    let changed = 0;
    for (const [personId, rating] of after) {
      if (before.get(personId) !== rating) changed += 1;
    }
    revalidatePath("/admin/settings");
    return { ok: true, changed };
  } catch {
    return { ok: false, error: "Couldn't save the weights. Try again." };
  }
}
