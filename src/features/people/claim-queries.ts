import "server-only";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { ClaimStatus } from "@/lib/validations/claim";
import type { Position } from "@/lib/validations/profile";

// Claim reads (appflow.md 2–3, 12; schema.md 6 reviewable_claims, 7). The claimant reads his own
// claims through RLS; reviewers read their queue through reviewable_claims(), because captains
// can't read accounts. The claimant's email comes back for admins only.

export type ClaimTeam = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl: string | null;
};

export type MyClaim = {
  id: string;
  status: ClaimStatus;
  message: string | null;
  position: Position | null;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  /** null when the profile was deleted since (RLS hides deleted people) */
  person: {
    id: string;
    fullName: string;
    batchYear: number | null;
    photoUrl: string | null;
    team: ClaimTeam | null;
  } | null;
};

type MyClaimRow = {
  id: string;
  status: ClaimStatus;
  message: string | null;
  position: Position | null;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  people: {
    id: string;
    full_name: string;
    batch_year: number | null;
    photo_path: string | null;
    team_members: {
      left_at: string | null;
      teams: {
        id: string;
        name: string;
        short_name: string;
        primary_color: string;
        logo_path: string | null;
      } | null;
    }[];
  } | null;
};

/** The signed-in account's own claims, newest first (`/me/claims`, `/onboarding`). */
export async function getMyClaims(): Promise<MyClaim[]> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const uid = auth?.claims?.sub;
  if (!uid) return [];

  // filter by account: team managers can also read claims on their players (RLS)
  const { data, error } = await supabase
    .from("claims")
    .select(
      "id, status, message, position, reject_reason, created_at, reviewed_at, people(id, full_name, batch_year, photo_path, team_members(left_at, teams(id, name, short_name, primary_color, logo_path)))",
    )
    .eq("account_id", uid)
    .is("people.team_members.left_at", null)
    .order("created_at", { ascending: false })
    .returns<MyClaimRow[]>();
  if (error) throw new Error(`Couldn't load your claims: ${error.message}`);

  return data.map((row) => {
    const team = row.people?.team_members.find((m) => m.left_at === null && m.teams)?.teams;
    return {
      id: row.id,
      status: row.status,
      message: row.message,
      position: row.position,
      rejectReason: row.reject_reason,
      createdAt: row.created_at,
      reviewedAt: row.reviewed_at,
      person: row.people
        ? {
            id: row.people.id,
            fullName: row.people.full_name,
            batchYear: row.people.batch_year,
            photoUrl: avatarUrl(row.people.photo_path),
            team: team
              ? {
                  id: team.id,
                  name: team.name,
                  shortName: team.short_name,
                  color: team.primary_color,
                  logoUrl: teamImageUrl("team-logos", team.logo_path),
                }
              : null,
          }
        : null,
    };
  });
}

export type ReviewableClaim = {
  id: string;
  message: string | null;
  /** the position the claimant picked (only when the profile had none) */
  claimPosition: Position | null;
  createdAt: string;
  person: {
    id: string;
    fullName: string;
    batchYear: number | null;
    photoUrl: string | null;
    /** null = no football profile yet (an unclaimed owner) */
    position: Position | null;
    teamId: string | null;
  };
  claimant: {
    /** login display name from the provider */
    name: string | null;
    /** admins only */
    email: string | null;
  };
};

/**
 * Pending claims the caller may review: one team's (manage page Claims tab) or, with null,
 * every pending claim (admins, `/admin`). Anyone else gets an empty list.
 */
export async function getReviewableClaims(teamId: string | null): Promise<ReviewableClaim[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reviewable_claims", {
    // the generated types can't express a nullable argument; null = the admin queue
    p_team_id: teamId as string,
  });
  if (error) throw new Error(`Couldn't load claims: ${error.message}`);

  return data.map((row) => ({
    id: row.claim_id,
    message: row.message,
    claimPosition: row.claim_position,
    createdAt: row.created_at,
    person: {
      id: row.person_id,
      fullName: row.person_name,
      batchYear: row.person_batch_year,
      photoUrl: avatarUrl(row.person_photo_path),
      position: row.person_position,
      teamId: row.person_team_id,
    },
    claimant: { name: row.claimant_name, email: row.claimant_email },
  }));
}
