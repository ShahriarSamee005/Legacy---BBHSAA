import "server-only";

import { createClient } from "@/lib/supabase/server";

export type SignedInAccount = {
  displayName: string | null;
  email: string | null;
};

/**
 * The signed-in user's account for the navigation, or null for visitors.
 * Blocked users never get here: proxy.ts signs them out first.
 */
export async function getSignedInAccount(): Promise<SignedInAccount | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;

  const { data: account } = await supabase
    .from("accounts")
    .select("display_name, email")
    .eq("id", uid)
    .maybeSingle();

  return {
    displayName: account?.display_name ?? null,
    email: account?.email ?? (typeof data.claims.email === "string" ? data.claims.email : null),
  };
}
