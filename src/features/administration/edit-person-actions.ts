"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { personIdSchema } from "@/lib/validations/moderation";
import { adminPersonSchema, type AdminPersonFormValues } from "@/lib/validations/profile";

// Admin Edit person (appflow.md 13e, schema.md 6 admin_update_person; step 5.2). Input is checked
// here and again by the database function; saving returns to /admin/people with "Saved".

export type EditPersonFieldErrors = Partial<Record<keyof AdminPersonFormValues, string>>;
export type EditPersonResult = {
  ok: false;
  fieldErrors?: EditPersonFieldErrors;
  formError?: string;
};

const GENERIC_ERROR = "Something went wrong. Please try again.";

/** The generated types can't express nullable arguments; the function treats null as empty. */
const nullable = <T>(value: T | null) => value as T;

function fromDbError(error: { code?: string; message: string }): EditPersonResult {
  const text = error.message;
  if (error.code === "42501" || error.code === "P0002") return { ok: false, formError: text };
  if (error.code === "22023" || error.code === "23514") {
    if (/reason/i.test(text)) return { ok: false, fieldErrors: { reason: text } };
    if (/full name/i.test(text)) return { ok: false, fieldErrors: { fullName: text } };
    if (/nickname/i.test(text)) return { ok: false, fieldErrors: { nickname: text } };
    if (/batch/i.test(text)) return { ok: false, fieldErrors: { batchYear: text } };
    if (/bio/i.test(text)) return { ok: false, fieldErrors: { bio: text } };
    if (/position/i.test(text)) return { ok: false, fieldErrors: { position: text } };
    if (/phone/i.test(text)) return { ok: false, fieldErrors: { phone: text } };
    return { ok: false, formError: text };
  }
  return { ok: false, formError: GENERIC_ERROR };
}

export async function updatePerson(
  personId: string,
  hasFootballId: boolean,
  values: AdminPersonFormValues,
): Promise<EditPersonResult> {
  const id = personIdSchema.safeParse(personId);
  if (!id.success) return { ok: false, formError: GENERIC_ERROR };
  const parsed = adminPersonSchema(hasFootballId).safeParse(values);
  if (!parsed.success) {
    const fieldErrors: EditPersonFieldErrors = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as keyof AdminPersonFormValues] ??= issue.message;
    }
    return { ok: false, fieldErrors };
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_person", {
    p_person_id: id.data,
    p_full_name: input.fullName,
    p_nickname: nullable(input.nickname),
    p_batch_year: nullable(input.batchYear),
    p_position: nullable(input.position),
    p_bio: nullable(input.bio),
    p_phone: nullable(input.phone),
    p_reason: input.reason,
  });
  if (error) return fromDbError(error);

  revalidatePath("/admin", "layout");
  revalidatePath("/players", "layout");
  revalidatePath("/teams", "layout");
  redirect(`/admin/people?q=${encodeURIComponent(input.fullName)}&saved=1`);
}
