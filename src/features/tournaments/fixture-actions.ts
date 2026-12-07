"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { reasonSchema } from "@/lib/validations/moderation";
import { fixtureSchema, type FixtureValues } from "@/lib/validations/tournament";

import type { ActionResult, FieldErrors } from "./actions";
import { dbMessage, GENERIC_ERROR } from "./db-errors";

// Fixture writes for the builder's Fixtures step (appflow.md 7 step 5; step 3.3). They go through
// the 3.2 functions (schema.md 6): create_match, update_match (scheduled matches only),
// delete_match (scheduled or cancelled) and cancel_match (with a reason). The fixture trigger
// checks the stage, group, teams and the "winner goes to" link.

const idSchema = z.guid();

function refresh(tournamentId: string) {
  revalidatePath("/admin/tournaments");
  revalidatePath(`/admin/tournaments/${tournamentId}`);
}

/** Field the database message is about, so it can sit under the right input. */
function fieldFor(message: string): string | null {
  if (/home team/i.test(message)) return "homeTeamId";
  if (/away team|play itself/i.test(message)) return "awayTeamId";
  if (/group/i.test(message)) return "groupId";
  if (/round number/i.test(message)) return "roundNo";
  if (/next match|winner|later knockout round/i.test(message)) return "nextMatchId";
  return null;
}

/** Adds a fixture (`matchId` null) or edits a scheduled one. */
export async function saveFixture(
  tournamentId: string,
  matchId: string | null,
  values: FixtureValues,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  if (matchId !== null && !idSchema.safeParse(matchId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const parsed = fixtureSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: FieldErrors = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { ok: false, fieldErrors };
  }
  const input = parsed.data;
  // The generated types can't express nullable arguments; null means "none" / TBD.
  const args = {
    p_stage_id: input.stageId,
    p_group_id: input.groupId as string,
    p_round_label: input.roundLabel as string,
    p_round_no: input.roundNo as number,
    p_match_no: input.matchNo as number,
    p_home_team_id: input.homeTeamId as string,
    p_away_team_id: input.awayTeamId as string,
    p_kickoff_at: input.kickoff as string,
    p_venue: input.venue as string,
    p_next_match_id: input.nextMatchId as string,
    p_next_match_side: input.nextMatchSide as "home" | "away",
  };

  const supabase = await createClient();
  const { error } =
    matchId === null
      ? await supabase.rpc("create_match", { p_tournament_id: tournamentId, ...args })
      : await supabase.rpc("update_match", { p_match_id: matchId, ...args });
  if (error) {
    const message = dbMessage(error);
    const field = fieldFor(message);
    return field ? { ok: false, fieldErrors: { [field]: message } } : { ok: false, error: message };
  }

  refresh(tournamentId);
  return { ok: true };
}

export async function deleteFixture(tournamentId: string, matchId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(matchId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_match", { p_match_id: matchId });
  if (error) return { ok: false, error: dbMessage(error) };

  refresh(tournamentId);
  return { ok: true };
}

/** Cancels a scheduled fixture; the reason is kept in the audit log (schema.md 6). */
export async function cancelFixture(
  tournamentId: string,
  matchId: string,
  reason: string,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(matchId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const parsed = reasonSchema.safeParse(reason ?? "");
  if (!parsed.success)
    return { ok: false, fieldErrors: { reason: parsed.error.issues[0].message } };

  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_match", {
    p_match_id: matchId,
    p_reason: parsed.data,
  });
  if (error) return { ok: false, error: dbMessage(error) };

  refresh(tournamentId);
  return { ok: true };
}
