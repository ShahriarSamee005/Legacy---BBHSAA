import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { Position } from "@/lib/validations/profile";

// Reads for the admin merge and edit screens (appflow.md 13e, step 5.2). Admins read emails and
// phones through RLS; deleted people stay hidden (schema.md 7).

export type AdminPersonCard = {
  id: string;
  fullName: string;
  nickname: string | null;
  batchYear: number | null;
  photoUrl: string | null;
  hasFootballId: boolean;
  position: Position | null;
  bio: string | null;
  phone: string | null;
  /** null = unclaimed */
  account: { email: string | null; isAdmin: boolean } | null;
  currentTeam: { name: string; shortName: string; color: string; logoUrl: string | null } | null;
  /** Finished matches he appeared in. */
  appearances: number;
};

type PersonRow = {
  id: string;
  full_name: string;
  nickname: string | null;
  batch_year: number | null;
  photo_path: string | null;
  account_id: string | null;
  football_profiles: { position: Position; bio: string | null } | null;
  people_private: { phone: string | null } | null;
  accounts: { email: string | null; is_admin: boolean } | null;
  team_members: {
    left_at: string | null;
    teams: { name: string; short_name: string; primary_color: string; logo_path: string | null };
  }[];
};

/** One person with what the edit and merge screens show; null when unknown or deleted. */
export async function getAdminPersonCard(personId: string): Promise<AdminPersonCard | null> {
  const supabase = await createClient();
  const [person, career] = await Promise.all([
    supabase
      .from("people")
      .select(
        "id, full_name, nickname, batch_year, photo_path, account_id, football_profiles(position, bio), people_private(phone), accounts!people_account_id_fkey(email, is_admin), team_members(left_at, teams(name, short_name, primary_color, logo_path))",
      )
      .eq("id", personId)
      .maybeSingle<PersonRow>(),
    supabase
      .from("v_player_career_stats")
      .select("appearances")
      .eq("person_id", personId)
      .maybeSingle(),
  ]);
  if (person.error || career.error) throw new Error("Couldn't load the person.");
  const row = person.data;
  if (!row) return null;
  const current = row.team_members.find((membership) => membership.left_at === null)?.teams;
  return {
    id: row.id,
    fullName: row.full_name,
    nickname: row.nickname,
    batchYear: row.batch_year,
    photoUrl: avatarUrl(row.photo_path),
    hasFootballId: row.football_profiles !== null,
    position: row.football_profiles?.position ?? null,
    bio: row.football_profiles?.bio ?? null,
    phone: row.people_private?.phone ?? null,
    account: row.account_id
      ? { email: row.accounts?.email ?? null, isAdmin: row.accounts?.is_admin ?? false }
      : null,
    currentTeam: current
      ? {
          name: current.name,
          shortName: current.short_name,
          color: current.primary_color,
          logoUrl: teamImageUrl("team-logos", current.logo_path),
        }
      : null,
    appearances: career.data?.appearances ?? 0,
  };
}

/** merge_people_preview's answer (schema.md 6). */
export type MergePreview = {
  lineups: number;
  goals_and_cards: number;
  assists: number;
  match_awards: number;
  tournament_awards: number;
  memberships: number;
  current_team_moves: boolean;
  same_team: boolean;
  teams_owned: number;
  teams_captained: number;
  reports: number;
  pending_invites: number;
  pending_claims: number;
  account_moves: boolean;
  blockers: string[];
};

export async function getMergePreview(keepId: string, dropId: string): Promise<MergePreview> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("merge_people_preview", {
    p_keep_id: keepId,
    p_drop_id: dropId,
  });
  if (error) throw new Error(`Couldn't preview the merge: ${error.message}`);
  return data as unknown as MergePreview;
}

/**
 * Which of the two to keep when the admin hasn't picked (appflow.md 13e): the claimed one, else
 * the one with more match history, else the first.
 */
export function suggestKeep(a: AdminPersonCard, b: AdminPersonCard): string {
  if (a.account && !b.account) return a.id;
  if (b.account && !a.account) return b.id;
  return b.appearances > a.appearances ? b.id : a.id;
}
