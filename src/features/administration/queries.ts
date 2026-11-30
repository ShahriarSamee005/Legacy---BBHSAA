import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";
import type { Position } from "@/lib/validations/profile";

// Admin reads (appflow.md 1 /admin, /admin/people, /admin/blocked). RLS lets admins read
// account emails and the blocklist; deleted profiles stay hidden (schema.md 7), so the blocked
// list comes from admin_blocked_list().

/** True when the signed-in user is an active admin (is_admin() in the database). */
export async function isAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
}

export type AdminPerson = {
  id: string;
  fullName: string;
  batchYear: number | null;
  position: Position | null;
  photoUrl: string | null;
  hasPhoto: boolean;
  /** null = unclaimed */
  account: { email: string | null; isAdmin: boolean } | null;
};

type PersonRow = {
  id: string;
  full_name: string;
  batch_year: number | null;
  photo_path: string | null;
  account_id: string | null;
  football_profiles: { position: Position; card_cutout_path: string | null } | null;
  accounts: { email: string | null; is_admin: boolean } | null;
};

export const ADMIN_PEOPLE_LIMIT = 50;

/** People for /admin/people: name search, A–Z, first 50 (design.md 11.4). */
export async function getAdminPeople(search: string): Promise<AdminPerson[]> {
  const supabase = await createClient();
  let query = supabase
    .from("people")
    .select(
      "id, full_name, batch_year, photo_path, account_id, football_profiles(position, card_cutout_path), accounts!people_account_id_fkey(email, is_admin)",
    )
    .order("full_name")
    .limit(ADMIN_PEOPLE_LIMIT);
  const term = search.trim();
  if (term) query = query.ilike("full_name", `%${term.replace(/[%_\\]/g, "\\$&")}%`);

  const { data, error } = await query.returns<PersonRow[]>();
  if (error) throw new Error(`Couldn't load people: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    batchYear: row.batch_year,
    position: row.football_profiles?.position ?? null,
    photoUrl: avatarUrl(row.photo_path),
    hasPhoto: Boolean(row.photo_path || row.football_profiles?.card_cutout_path),
    account: row.account_id
      ? { email: row.accounts?.email ?? null, isAdmin: row.accounts?.is_admin ?? false }
      : null,
  }));
}

export type AdminCounts = { people: number; blocked: number };

/** Counts for the /admin tiles. */
export async function getAdminCounts(): Promise<AdminCounts> {
  const supabase = await createClient();
  const [people, blocked] = await Promise.all([
    supabase.from("people").select("id", { count: "exact", head: true }),
    supabase.from("blocked_emails").select("email", { count: "exact", head: true }),
  ]);
  if (people.error || blocked.error) throw new Error("Couldn't load the admin counts.");
  return { people: people.count ?? 0, blocked: blocked.count ?? 0 };
}

export type BlockedEmail = {
  email: string;
  reason: string;
  blockedAt: string;
  blockedByName: string | null;
  person: { id: string; name: string; deleted: boolean } | null;
};

/** Blocked emails for /admin/blocked, newest first (design.md 11.4). */
export async function getBlockedEmails(): Promise<BlockedEmail[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_blocked_list");
  if (error) throw new Error(`Couldn't load blocked emails: ${error.message}`);
  return (data ?? []).map((row) => ({
    email: row.email,
    reason: row.reason,
    blockedAt: row.blocked_at,
    blockedByName: row.blocked_by_name,
    person:
      row.person_id && row.person_name
        ? { id: row.person_id, name: row.person_name, deleted: row.person_deleted }
        : null,
  }));
}
