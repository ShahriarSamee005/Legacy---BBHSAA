import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";

export type SignedInAccount = {
  displayName: string | null;
  email: string | null;
  /** Active admin (accounts.is_admin): shows the Admin link (appflow.md 1 Navigation). */
  isAdmin: boolean;
  /** Pending team invites to the user's own profile: the badge on Me (design.md 10.1). */
  pendingInvites: number;
};

/**
 * The signed-in user's account for the navigation, or null for visitors.
 * Blocked users never get here: proxy.ts signs them out first.
 * Cached per request: the layout and the page both ask (teckstack.md 11 "Function region").
 */
export const getSignedInAccount = cache(async (): Promise<SignedInAccount | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return null;

  const [{ data: account }, { count: pendingInvites }] = await Promise.all([
    supabase.from("accounts").select("display_name, email, is_admin").eq("id", uid).maybeSingle(),
    // only invites to his own profile: a team manager can also read his team's invites (RLS)
    supabase
      .from("invites")
      .select("id, people!inner(account_id)", { count: "exact", head: true })
      .eq("status", "pending")
      .eq("people.account_id", uid),
  ]);

  return {
    displayName: account?.display_name ?? null,
    email: account?.email ?? (typeof data.claims.email === "string" ? data.claims.email : null),
    isAdmin: account?.is_admin ?? false,
    pendingInvites: pendingInvites ?? 0,
  };
});
