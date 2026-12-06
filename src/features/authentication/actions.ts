"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { STATUS_COOKIE } from "@/lib/supabase/proxy";

import { findProvider } from "./providers";

async function siteOrigin() {
  const configured = process.env.NEXT_PUBLIC_APP_URL;
  if (configured) return configured.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? `http://${h.get("host") ?? "localhost:3000"}`;
}

/** Starts an OAuth sign-in with a provider from the providers list (form field "provider"). */
export async function signInWithProvider(formData: FormData) {
  const provider = findProvider(formData.get("provider"));
  if (!provider) redirect("/login?error=signin");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.id,
    options: {
      redirectTo: `${await siteOrigin()}/auth/callback`,
      ...(provider.queryParams && { queryParams: { ...provider.queryParams } }),
    },
  });

  if (error || !data.url) redirect("/login?error=signin");
  redirect(data.url);
}

/** Signs out on this device and goes home. */
export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  (await cookies()).delete(STATUS_COOKIE);
  redirect("/");
}
