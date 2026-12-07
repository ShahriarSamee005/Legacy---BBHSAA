"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { tournamentAwardSchema, type TournamentAward } from "@/lib/validations/tournament";

import { dbMessage, GENERIC_ERROR } from "./db-errors";

// Completion writes (appflow.md 7 "Complete", schema.md 4.3, 4.4; step 5.3). Admins write the
// status and tournament_awards directly (RLS: active admins only); the triggers check the rest:
// no live match when completing, the award list, and that the winner appeared in a finished match.

export type CompletionResult = { ok: true } | { ok: false; error: string };

function refresh(tournamentId: string, slug: string | null) {
  revalidatePath(`/admin/tournaments/${tournamentId}`);
  revalidatePath("/admin/tournaments");
  revalidatePath("/tournaments", "layout");
  if (slug) revalidatePath(`/tournaments/${slug}`);
  revalidatePath("/players", "layout");
  revalidatePath("/");
}

/** Saves one award row; an empty player removes the award. */
export async function saveTournamentAward(
  tournamentId: string,
  award: TournamentAward,
  personId: string,
  note: string,
): Promise<CompletionResult> {
  const input = tournamentAwardSchema.safeParse({ tournamentId, award, personId, note });
  if (!input.success) {
    const issue = input.error.issues[0]!;
    return { ok: false, error: issue.path[0] === "note" ? issue.message : GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { data, error } = input.data.personId
    ? await supabase
        .from("tournament_awards")
        .upsert(
          {
            tournament_id: input.data.tournamentId,
            award: input.data.award,
            person_id: input.data.personId,
            note: input.data.note,
          },
          { onConflict: "tournament_id,award" },
        )
        .select("tournament:tournaments(slug)")
        .single()
    : await supabase
        .from("tournament_awards")
        .delete()
        .eq("tournament_id", input.data.tournamentId)
        .eq("award", input.data.award)
        .select("tournament:tournaments(slug)")
        .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error) };
  const slug = (data as { tournament: { slug: string } | null } | null)?.tournament?.slug ?? null;
  refresh(input.data.tournamentId, slug);
  return { ok: true };
}

/** live → completed (refused by the database while a match is live). */
export async function completeTournament(tournamentId: string): Promise<CompletionResult> {
  const id = z.guid().safeParse(tournamentId);
  if (!id.success) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .update({ status: "completed" })
    .eq("id", id.data)
    .eq("status", "live")
    .select("slug")
    .maybeSingle();
  if (error) return { ok: false, error: dbMessage(error) };
  if (!data) return { ok: false, error: "Only a live tournament can be completed." };
  refresh(id.data, data.slug);
  return { ok: true };
}
