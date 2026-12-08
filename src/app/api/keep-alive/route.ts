import { createClient } from "@supabase/supabase-js";

import { supabaseEnv } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

// Daily keep-alive (teckstack.md 11 "Free-plan limits", plan.md 5.7): Supabase Free pauses a
// project after 7 idle days, so a Vercel Cron job (vercel.json, once a day on Hobby) calls this
// route, which runs one tiny read. Vercel sends `Authorization: Bearer $CRON_SECRET`; anything
// else gets 401, so the route can't be used to poke the database. A failed read answers 500, which
// shows in Vercel's cron logs.

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const { url, publishableKey } = supabaseEnv();
  const supabase = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.from("tournaments").select("id").limit(1);
  if (error) {
    console.error(`keep-alive: ${error.message}`);
    return Response.json({ ok: false }, { status: 500 });
  }
  return Response.json({ ok: true, at: new Date().toISOString() });
}
