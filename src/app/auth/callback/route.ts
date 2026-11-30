import { NextResponse, type NextRequest } from "next/server";

import { accountAccess } from "@/features/authentication/account-status";
import {
  classifySignInError,
  failureRedirect,
  safeNextPath,
} from "@/features/authentication/auth-errors";
import { createClient } from "@/lib/supabase/server";

// Finishes a provider sign-in (appflow.md 1, 2). Every failure, from any provider, is handled the
// same way: classified into "no email" or a generic sign-in error (auth-errors.ts).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const to = (path: string) => NextResponse.redirect(new URL(path, origin));

  const providerError = searchParams.get("error");
  const providerErrorText = searchParams.get("error_description");
  if (providerError || providerErrorText) {
    return to(failureRedirect(classifySignInError(providerError, providerErrorText)));
  }

  const code = searchParams.get("code");
  if (!code) return to(failureRedirect("signin"));

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return to(failureRedirect(classifySignInError(error?.code, error?.message)));
  }

  // Blocked from the start (no email, blocklisted, duplicate) or no account row: sign out again.
  const { data: row, error: lookupError } = await supabase
    .from("accounts")
    .select("status, blocked_reason")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!lookupError) {
    const access = accountAccess(row);
    if (!access.ok) {
      await supabase.auth.signOut({ scope: "local" });
      return to(`/login?blocked=${access.reason}`);
    }
  }

  // No football ID yet → onboarding (appflow.md 2, "When onboarding shows").
  const { data: personId } = await supabase.rpc("my_person_id");
  if (!personId) return to("/onboarding");

  return to(safeNextPath(searchParams.get("next")));
}
