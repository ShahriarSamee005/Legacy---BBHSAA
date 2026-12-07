"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { accountIdSchema, personIdSchema, reasonSchema } from "@/lib/validations/moderation";

// Grant / remove admin (appflow.md 13f, schema.md 6 admin_set_admin; step 5.4). The database
// checks the caller, the reason and the last-admin rule; these actions check input and call it.

export type AdminResult = { ok: true } | { ok: false; error: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

export async function setAdmin(
  accountId: string,
  isAdmin: boolean,
  reason: string,
): Promise<AdminResult> {
  const id = accountIdSchema.safeParse(accountId);
  const why = reasonSchema.safeParse(reason);
  if (!id.success) return { ok: false, error: GENERIC_ERROR };
  if (!why.success) return { ok: false, error: why.error.issues[0]!.message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_admin", {
    p_account_id: id.data,
    p_is_admin: isAdmin,
    p_reason: why.data,
  });
  if (error) {
    if (["42501", "22023", "P0002"].includes(error.code ?? "")) {
      return { ok: false, error: error.message };
    }
    return { ok: false, error: GENERIC_ERROR };
  }
  revalidatePath("/", "layout"); // the Admin link in the menu
  return { ok: true };
}

export type GrantCandidate = {
  accountId: string;
  email: string | null;
  isAdmin: boolean;
  blocked: boolean;
};

/** The login behind a claimed profile, for the Grant admin confirmation (admins read accounts). */
export async function lookupGrantCandidate(personId: string): Promise<GrantCandidate | null> {
  const id = personIdSchema.safeParse(personId);
  if (!id.success) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("people")
    .select("account_id, accounts!people_account_id_fkey(email, is_admin, status)")
    .eq("id", id.data)
    .maybeSingle<{
      account_id: string | null;
      accounts: { email: string | null; is_admin: boolean; status: string } | null;
    }>();
  if (!data?.account_id || !data.accounts) return null; // unclaimed, or not an admin reading
  return {
    accountId: data.account_id,
    email: data.accounts.email,
    isAdmin: data.accounts.is_admin,
    blocked: data.accounts.status === "blocked",
  };
}
