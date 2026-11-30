"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import {
  DELETE_CONFIRM_WORD,
  emailSchema,
  personIdSchema,
  reasonSchema,
} from "@/lib/validations/moderation";

// Admin moderation (prd.md 6.5, appflow.md 13b/13d, schema.md 6). The database functions check
// that the caller is an admin and enforce every rule; these actions check input, call them, then
// delete the person's photo files through the Storage API (a database function can't).

export type ModerationResult = { ok: true } | { ok: false; error: string };

type SupabaseClient = Awaited<ReturnType<typeof createClient>>;

const GENERIC_ERROR = "Something went wrong. Please try again.";

function fromDbError(error: { code?: string; message: string }): ModerationResult {
  // The functions' messages for these codes are written for admins (e.g. "You can't moderate
  // your own profile.").
  if (error.code === "42501" || error.code === "22023" || error.code === "P0002") {
    return { ok: false, error: error.message };
  }
  return { ok: false, error: GENERIC_ERROR };
}

/** Empties avatars/{personId}/ (schema.md 6: photo files). Best effort; logged on failure. */
async function deletePhotoFiles(supabase: SupabaseClient, personId: string) {
  const storage = supabase.storage.from("avatars");
  const { data, error } = await storage.list(personId, { limit: 1000 });
  if (error) {
    console.error(`Couldn't list photo files for ${personId}: ${error.message}`);
    return;
  }
  const paths = (data ?? []).map((file) => `${personId}/${file.name}`);
  if (paths.length === 0) return;
  const removed = await storage.remove(paths);
  if (removed.error) {
    console.error(`Couldn't delete photo files for ${personId}: ${removed.error.message}`);
  }
}

function refresh(personId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/players");
  if (personId) revalidatePath(`/players/${personId}`);
}

type PersonFunction = "admin_remove_photo" | "admin_delete_profile" | "admin_unlink_and_block";

async function moderatePerson(
  fn: PersonFunction,
  personId: string,
  reason: string,
): Promise<ModerationResult> {
  const id = personIdSchema.safeParse(personId);
  const why = reasonSchema.safeParse(reason);
  if (!id.success) return { ok: false, error: GENERIC_ERROR };
  if (!why.success) return { ok: false, error: why.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc(fn, { p_person_id: id.data, p_reason: why.data });
  if (error) return fromDbError(error);

  await deletePhotoFiles(supabase, id.data);
  refresh(id.data);
  return { ok: true };
}

/** Remove photo: the profile stays; the card shows the silhouette. */
export async function removePhoto(personId: string, reason: string) {
  return moderatePerson("admin_remove_photo", personId, reason);
}

/** Delete profile + block email. Needs the typed confirmation word (design.md 10.6). */
export async function deleteProfile(personId: string, reason: string, confirmation: string) {
  if (confirmation.trim() !== DELETE_CONFIRM_WORD) {
    return { ok: false, error: `Type ${DELETE_CONFIRM_WORD} to confirm.` } as const;
  }
  return moderatePerson("admin_delete_profile", personId, reason);
}

/** Unlink + block email: the profile goes back to unclaimed. */
export async function unlinkAndBlock(personId: string, reason: string) {
  return moderatePerson("admin_unlink_and_block", personId, reason);
}

/** Unblock: the email can sign in again (appflow.md 13d). */
export async function unblockEmail(email: string, reason: string): Promise<ModerationResult> {
  const address = emailSchema.safeParse(email);
  const why = reasonSchema.safeParse(reason);
  if (!address.success) return { ok: false, error: GENERIC_ERROR };
  if (!why.success) return { ok: false, error: why.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_unblock_email", {
    p_email: address.data,
    p_reason: why.data,
  });
  if (error) return fromDbError(error);
  refresh();
  return { ok: true };
}
