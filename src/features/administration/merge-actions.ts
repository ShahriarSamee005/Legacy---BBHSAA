"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { MERGE_CONFIRM_WORD, personIdSchema, reasonSchema } from "@/lib/validations/moderation";

// Merge people (prd.md A6, appflow.md 13e, schema.md 6 merge_people; step 5.2). The database checks
// the admin, the blockers and moves everything in one transaction; this action checks input, calls
// it, then empties the dropped person's photo folder (a database function can't delete files).

export type MergeResult = { ok: true; keepId: string } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function mergePeople(
  keepId: string,
  dropId: string,
  reason: string,
  confirmation: string,
): Promise<MergeResult> {
  const keep = personIdSchema.safeParse(keepId);
  const drop = personIdSchema.safeParse(dropId);
  const why = reasonSchema.safeParse(reason);
  if (!keep.success || !drop.success) return { ok: false, error: GENERIC_ERROR };
  if (!why.success) return { ok: false, error: why.error.issues[0]!.message };
  if (confirmation.trim() !== MERGE_CONFIRM_WORD) {
    return { ok: false, error: `Type ${MERGE_CONFIRM_WORD} to confirm.` };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("merge_people", {
    p_keep_id: keep.data,
    p_drop_id: drop.data,
    p_reason: why.data,
  });
  if (error) {
    // the function's messages for these codes are written for admins (the blockers)
    if (["42501", "22023", "P0002"].includes(error.code ?? "")) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: GENERIC_ERROR };
  }

  // the dropped person's photos (schema.md 6: photo files)
  const storage = supabase.storage.from("avatars");
  const { data: files } = await storage.list(drop.data, { limit: 1000 });
  const paths = (files ?? []).map((file) => `${drop.data}/${file.name}`);
  if (paths.length > 0) {
    const removed = await storage.remove(paths);
    if (removed.error) {
      console.error(`Couldn't delete photo files for ${drop.data}: ${removed.error.message}`);
    }
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/players", "layout");
  revalidatePath("/teams", "layout");
  revalidatePath("/tournaments", "layout");
  return { ok: true, keepId: keep.data };
}
