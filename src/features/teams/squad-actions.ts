"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { avatarUrl } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";
import { POSITIONS, type Position } from "@/lib/validations/profile";
import {
  addPlayerSchema,
  jerseyNumberSchema,
  nameWords,
  type AddPlayerValues,
} from "@/lib/validations/squad";

// Squad management writes (appflow.md 5, 6; schema.md 6). Every write is a database function that
// checks the caller again (owner / captain / admin, active account, active team); this file only
// checks the input shape and turns the function's error into a message. Those messages are
// written for users (supabase/migrations/…_teams.sql), so known error codes show them as they are.

export type SquadActionResult = { ok: true } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";
/** Any 8-4-4-4-12 hex id (the local seed ids aren't version 4; see features/teams/actions.ts). */
const idSchema = z.guid();
const USER_FACING_CODES = new Set(["42501", "P0002", "22023", "23505", "23514"]);

type DbError = { code?: string; message: string };

function failure(error: DbError): { ok: false; error: string } {
  if (error.code === "42501" && /not active/i.test(error.message)) {
    return { ok: false, error: "Your account can't make changes." };
  }
  if (error.code && USER_FACING_CODES.has(error.code)) return { ok: false, error: error.message };
  return { ok: false, error: GENERIC_ERROR };
}

function refreshTeam(teamId: string) {
  revalidatePath(`/teams/${teamId}/manage`);
  revalidatePath(`/teams/${teamId}`);
  revalidatePath("/teams");
  revalidatePath("/me/teams");
}

const ids = (...values: unknown[]) => values.every((value) => idSchema.safeParse(value).success);

// ---------------------------------------------------------------------------------------------
// Captain, jersey, position, remove, leave

/** Owner or admin appoints the captain from the current squad; null clears it (appflow.md 5). */
export async function setCaptain(
  teamId: string,
  personId: string | null,
): Promise<SquadActionResult> {
  if (!ids(teamId) || (personId !== null && !ids(personId))) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_captain", {
    p_team_id: teamId,
    p_person_id: personId as string,
  });
  if (error) return failure(error);
  refreshTeam(teamId);
  return { ok: true };
}

/** Inline jersey edit (appflow.md 6d): "" clears the number. */
export async function setJersey(
  teamId: string,
  personId: string,
  number: string,
): Promise<SquadActionResult> {
  if (!ids(teamId, personId)) return { ok: false, error: GENERIC_ERROR };
  const parsed = jerseyNumberSchema.safeParse(typeof number === "string" ? number : "");
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_jersey", {
    p_team_id: teamId,
    p_person_id: personId,
    p_number: parsed.data as number,
  });
  if (error) return failure(error);
  refreshTeam(teamId);
  return { ok: true };
}

/** Captain / owner / admin changes a squad player's position (appflow.md 6e). */
export async function setPlayerPosition(
  teamId: string,
  personId: string,
  position: Position,
): Promise<SquadActionResult> {
  if (!ids(teamId, personId) || !(POSITIONS as readonly string[]).includes(position)) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_player_position", {
    p_person_id: personId,
    p_position: position,
  });
  if (error) return failure(error);
  refreshTeam(teamId);
  revalidatePath(`/players/${personId}`);
  return { ok: true };
}

/** Ends the membership (appflow.md 6c); the database clears the captain if needed. */
export async function removeMember(teamId: string, personId: string): Promise<SquadActionResult> {
  if (!ids(teamId, personId)) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", {
    p_team_id: teamId,
    p_person_id: personId,
  });
  if (error) return failure(error);
  refreshTeam(teamId);
  revalidatePath(`/players/${personId}`);
  return { ok: true };
}

/** The signed-in player leaves his team (appflow.md 6c, 9). */
export async function leaveTeam(teamId: string): Promise<SquadActionResult> {
  if (!ids(teamId)) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.rpc("leave_team", { p_team_id: teamId });
  if (error) return failure(error);
  refreshTeam(teamId);
  revalidatePath("/players", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Invites (appflow.md 6a)

export type FreeAgentResult = {
  id: string;
  fullName: string;
  batchYear: number | null;
  photoUrl: string | null;
  /** already has a pending invite from this team */
  invited: boolean;
};

/**
 * Free agents with accounts whose name matches (appflow.md 6a: "shows free agents with accounts
 * only"). Deleted people are hidden by RLS; phone numbers are never read.
 */
export async function searchFreeAgents(teamId: string, query: string): Promise<FreeAgentResult[]> {
  const term = typeof query === "string" ? query.trim().slice(0, 80) : "";
  if (term.length < 2 || !ids(teamId)) return [];

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("people")
    .select(
      "id, full_name, batch_year, photo_path, team_members(id), football_profiles!inner(person_id)",
    )
    .not("account_id", "is", null)
    .ilike("full_name", `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
    .is("team_members.left_at", null)
    .is("team_members", null)
    .order("full_name")
    .limit(10);
  if (error) throw new Error("Couldn't search players.");
  if (data.length === 0) return [];

  const { data: pending } = await supabase
    .from("invites")
    .select("person_id")
    .eq("team_id", teamId)
    .eq("status", "pending")
    .in(
      "person_id",
      data.map((row) => row.id),
    );
  const invited = new Set((pending ?? []).map((row) => row.person_id));

  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    batchYear: row.batch_year,
    photoUrl: avatarUrl(row.photo_path),
    invited: invited.has(row.id),
  }));
}

export async function invitePlayer(teamId: string, personId: string): Promise<SquadActionResult> {
  if (!ids(teamId, personId)) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.rpc("invite_player", {
    p_team_id: teamId,
    p_person_id: personId,
  });
  if (error) return failure(error);
  revalidatePath(`/teams/${teamId}/manage`);
  return { ok: true };
}

export async function cancelInvite(teamId: string, inviteId: string): Promise<SquadActionResult> {
  if (!ids(teamId, inviteId)) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_invite", { p_invite_id: inviteId });
  if (error) return failure(error);
  revalidatePath(`/teams/${teamId}/manage`);
  return { ok: true };
}

/** The invited player accepts or declines (`/me/invites`). Accepting cancels his other invites. */
export async function respondInvite(inviteId: string, accept: boolean): Promise<SquadActionResult> {
  if (!ids(inviteId)) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_invite", {
    p_invite_id: inviteId,
    p_accept: accept === true,
  });
  if (error) return failure(error);
  revalidatePath("/me/invites");
  revalidatePath("/me/teams");
  revalidatePath("/teams", "layout");
  revalidatePath("/players", "layout");
  // the invites badge is in every layout
  revalidatePath("/", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Add a player who isn't on the app (appflow.md 6b)

export type PossibleDuplicate = {
  id: string;
  fullName: string;
  batchYear: number | null;
  photoUrl: string | null;
  claimed: boolean;
  teamName: string | null;
};

/**
 * "Is this one of these?" (appflow.md 6b; plan.md 2.5 decision): people in the same batch whose
 * name shares a word of 3+ letters with the new name. No batch → name words only.
 */
export async function findPossibleDuplicates(
  fullName: string,
  batchYear: number | null,
): Promise<PossibleDuplicate[]> {
  const words = nameWords(typeof fullName === "string" ? fullName : "").slice(0, 5);
  if (words.length === 0) return [];
  const supabase = await createClient();
  // words are letters only (nameWords), so they're safe inside the or() filter
  let query = supabase
    .from("people")
    .select("id, full_name, batch_year, photo_path, account_id, team_members(left_at, teams(name))")
    .or(words.map((word) => `full_name.ilike.*${word}*`).join(","))
    .is("team_members.left_at", null)
    .order("full_name")
    .limit(6);
  if (typeof batchYear === "number") query = query.eq("batch_year", batchYear);

  const { data, error } = await query.returns<
    {
      id: string;
      full_name: string;
      batch_year: number | null;
      photo_path: string | null;
      account_id: string | null;
      team_members: { left_at: string | null; teams: { name: string } | null }[];
    }[]
  >();
  if (error) throw new Error("Couldn't check for duplicates.");
  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    batchYear: row.batch_year,
    photoUrl: avatarUrl(row.photo_path),
    claimed: row.account_id !== null,
    teamName: row.team_members.find((m) => m.left_at === null)?.teams?.name ?? null,
  }));
}

export type AddPlayerFieldErrors = Partial<Record<keyof AddPlayerValues, string>>;
export type AddPlayerResult =
  | { ok: true; personId: string }
  | { ok: false; fieldErrors?: AddPlayerFieldErrors; formError?: string };

export async function addUnclaimedPlayer(
  teamId: string,
  values: AddPlayerValues,
): Promise<AddPlayerResult> {
  if (!ids(teamId)) return { ok: false, formError: GENERIC_ERROR };
  const parsed = addPlayerSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: AddPlayerFieldErrors = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as keyof AddPlayerValues] ??= issue.message;
    }
    return { ok: false, fieldErrors };
  }
  const input = parsed.data;

  const supabase = await createClient();
  const { data: personId, error } = await supabase.rpc("add_unclaimed_player", {
    p_team_id: teamId,
    p_full_name: input.fullName,
    // the generated types can't express nullable arguments
    p_batch_year: input.batchYear as number,
    p_position: input.position,
    p_jersey_number: input.jerseyNumber as number,
  });
  if (error || !personId) {
    const result = failure(error ?? { message: "no person id" });
    if (/jersey/i.test(result.error))
      return { ok: false, fieldErrors: { jerseyNumber: result.error } };
    if (/batch/i.test(result.error)) return { ok: false, fieldErrors: { batchYear: result.error } };
    if (/name/i.test(result.error)) return { ok: false, fieldErrors: { fullName: result.error } };
    return { ok: false, formError: result.error };
  }
  refreshTeam(teamId);
  revalidatePath("/players");
  return { ok: true, personId };
}
