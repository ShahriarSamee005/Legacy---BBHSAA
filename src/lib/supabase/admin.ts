import "server-only";

import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

import { supabaseEnv } from "./env";

/**
 * Supabase client with the SECRET key (bypasses RLS). Server only, and only for the card image
 * cache in the generated-cards bucket (step 4.5, teckstack.md 7, schema.md 8): nothing else in the
 * app uses it. The key is read from SUPABASE_SECRET_KEY, never a NEXT_PUBLIC_ variable
 * (CLAUDE.md hard rules).
 */
export function createAdminClient() {
  const { url } = supabaseEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("Missing SUPABASE_SECRET_KEY (server only; see .env.example).");
  }
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
