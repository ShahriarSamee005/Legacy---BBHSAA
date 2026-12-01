"use server";

import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { claimIdSchema, claimSchema, type ClaimFormValues } from "@/lib/validations/claim";
import { reasonSchema } from "@/lib/validations/moderation";

// Claim server actions (appflow.md 2–3; schema.md 6 submit_claim, cancel_my_claim, review_claim).
// Input is checked again here; the database functions check it a last time.

const GENERIC_ERROR = "Something went wrong. Please try again.";

export type ClaimFieldErrors = Partial<Record<"message" | "position", string>>;
export type SubmitClaimResult =
  { ok: true } | { ok: false; error?: string; fieldErrors?: ClaimFieldErrors };
export type ClaimActionResult = { ok: true } | { ok: false; error: string };

/**
 * The generated types can't express nullable function arguments, but the database functions
 * treat null as "none".
 */
const nullable = <T>(value: T | null) => value as T;

function revalidateClaimPages() {
  revalidatePath("/onboarding");
  revalidatePath("/me/claims");
  revalidatePath("/admin");
  revalidatePath("/teams/[id]/manage", "page");
}

/** Onboarding: ask to be linked to an unclaimed profile ("This is me"). */
export async function submitClaim(values: ClaimFormValues): Promise<SubmitClaimResult> {
  const parsed = claimSchema.safeParse(values);
  if (!parsed.success) {
    const fieldErrors: ClaimFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0];
      if (field === "message" || field === "position") fieldErrors[field] ??= issue.message;
    }
    return Object.keys(fieldErrors).length
      ? { ok: false, fieldErrors }
      : { ok: false, error: GENERIC_ERROR };
  }

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("submit_claim", {
    p_person_id: input.personId,
    p_message: nullable(input.message),
    p_position: nullable(input.position),
  });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Your account can't make changes." };
    if (error.code === "23505" || error.code === "P0002")
      return { ok: false, error: error.message };
    if (error.code === "22023") {
      if (/position/i.test(error.message))
        return { ok: false, fieldErrors: { position: error.message } };
      if (/message/i.test(error.message))
        return { ok: false, fieldErrors: { message: error.message } };
      return { ok: false, error: error.message };
    }
    return { ok: false, error: GENERIC_ERROR };
  }

  revalidateClaimPages();
  return { ok: true };
}

/** "Withdraw claim": the claimant cancels his own pending claim. */
export async function withdrawClaim(): Promise<ClaimActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_my_claim");
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Your account can't make changes." };
    if (error.code === "P0002") return { ok: false, error: "You have no pending claim." };
    return { ok: false, error: GENERIC_ERROR };
  }
  revalidateClaimPages();
  return { ok: true };
}

/** Approve or reject (with a reason the claimant sees). Admin or the person's team managers. */
export async function reviewClaim(
  claimId: string,
  approve: boolean,
  reason: string,
): Promise<ClaimActionResult> {
  if (!claimIdSchema.safeParse(claimId).success) return { ok: false, error: GENERIC_ERROR };
  let checkedReason: string | null = null;
  if (!approve) {
    const parsed = reasonSchema.safeParse(reason ?? "");
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    checkedReason = parsed.data;
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_claim", {
    p_claim_id: claimId,
    p_approve: approve === true,
    p_reason: nullable(checkedReason),
  });
  if (error) {
    if (["42501", "22023", "23505"].includes(error.code))
      return { ok: false, error: error.message };
    if (error.code === "P0002") return { ok: false, error: "That claim no longer exists." };
    return { ok: false, error: GENERIC_ERROR };
  }

  revalidateClaimPages();
  if (approve) revalidatePath("/players", "layout");
  return { ok: true };
}
