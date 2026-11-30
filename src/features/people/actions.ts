"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import {
  createFootballIdSchema,
  updateProfileSchema,
  type ProfileFormValues,
} from "@/lib/validations/profile";

// Server actions for the football ID (appflow.md 2) and /me. Input is checked again here; the
// database functions check it a last time and are the only way to write (schema.md principle 6).

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;
export type ProfileActionResult =
  { ok: true } | { ok: false; fieldErrors?: ProfileFieldErrors; formError?: string };

type DbError = { code?: string; message: string };

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0] as keyof ProfileFormValues;
    errors[field] ??= issue.message;
  }
  return errors;
}

/** Turns a database error into a message next to the right field, or a form-level message. */
function fromDbError(error: DbError): ProfileActionResult {
  const text = error.message;
  if (error.code === "42501") return { ok: false, formError: "Your account can't make changes." };
  if (error.code === "23505") return { ok: false, formError: "You already have a football ID." };
  if (error.code === "22023" || error.code === "23514") {
    if (/full.?name|full_name/i.test(text)) return { ok: false, fieldErrors: { fullName: text } };
    if (/batch/i.test(text)) return { ok: false, fieldErrors: { batchYear: text } };
    if (/position/i.test(text)) return { ok: false, fieldErrors: { position: text } };
    if (/phone/i.test(text))
      return { ok: false, fieldErrors: { phone: "That phone number isn't valid." } };
    if (/nickname/i.test(text))
      return { ok: false, fieldErrors: { nickname: "That nickname is too long." } };
    if (/bio/i.test(text)) return { ok: false, fieldErrors: { bio: "That bio is too long." } };
  }
  return { ok: false, formError: "Something went wrong. Please try again." };
}

/**
 * Optional arguments are sent as null when empty. The generated types can't express nullable
 * function arguments, but the database functions treat null (and "") as "leave empty".
 */
const nullable = <T>(value: T | null) => value as T;

/** Onboarding: create the caller's football ID, then go on to the card photo step. */
export async function createFootballId(values: ProfileFormValues): Promise<ProfileActionResult> {
  const parsed = createFootballIdSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_football_id", {
    p_full_name: input.fullName,
    p_nickname: nullable(input.nickname),
    p_batch_year: nullable(input.batchYear),
    p_position: input.position,
    p_phone: nullable(input.phone),
  });

  if (error) {
    if (error.code === "23505") redirect("/me"); // already has one: nothing to create
    return fromDbError(error);
  }

  revalidatePath("/players");
  // step 3: the card photo (appflow.md 2); it can be skipped
  redirect("/onboarding?step=photo");
}

/** /me: save every field at once (schema.md 6 update_my_profile). */
export async function updateMyProfile(values: ProfileFormValues): Promise<ProfileActionResult> {
  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_profile", {
    p_full_name: input.fullName,
    p_nickname: nullable(input.nickname),
    p_batch_year: nullable(input.batchYear),
    p_position: input.position,
    p_bio: nullable(input.bio),
    p_phone: nullable(input.phone),
  });
  if (error) return fromDbError(error);

  revalidatePath("/me");
  revalidatePath("/players", "layout");
  return { ok: true };
}
