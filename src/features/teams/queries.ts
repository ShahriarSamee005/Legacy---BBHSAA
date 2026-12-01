import "server-only";

import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";

// Server-side reads for teams. Public team pages arrive in 2.4; this step needs the caller's own
// registration requests (appflow.md 4a: pending shows as Pending, rejected shows the reason).

export type TeamStatus = "pending" | "active" | "rejected" | "archived";

export type TeamRequest = {
  id: string;
  name: string;
  shortName: string;
  logoPath: string | null;
  jerseyPath: string | null;
  primaryColor: string;
  status: TeamStatus;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
};

/** Public URL of a file in one of the public team buckets, or null. */
export function teamImageUrl(
  bucket: "team-logos" | "team-jerseys",
  path: string | null | undefined,
): string | null {
  if (!path) return null;
  return `${supabaseEnv().url}/storage/v1/object/public/${bucket}/${path}`;
}

/** Teams the signed-in user asked to register, newest first (RLS: requester sees all his). */
export async function getMyTeamRequests(): Promise<TeamRequest[]> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const uid = claims?.claims?.sub;
  if (!uid) return [];

  const { data, error } = await supabase
    .from("teams")
    .select(
      "id, name, short_name, logo_path, jersey_path, primary_color, status, reject_reason, created_at, reviewed_at",
    )
    .eq("requested_by", uid)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`Couldn't load your team requests: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoPath: row.logo_path,
    jerseyPath: row.jersey_path,
    primaryColor: row.primary_color,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
  }));
}
