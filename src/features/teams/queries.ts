import "server-only";

import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { sortSquad } from "@/lib/utilities/squad";
import type { Position } from "@/lib/validations/profile";

// Server-side reads for teams: the caller's own registration requests (appflow.md 4a) and the
// public team and owner pages (appflow.md 10). Public pages show **active** teams only
// (plan.md 2.4 decision); RLS would also return a requester's own pending team, so every public
// read filters status = 'active' itself. Public reads never touch people_private.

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

// ---------------------------------------------------------------------------
// Public team and owner pages (plan.md 2.4)
// ---------------------------------------------------------------------------

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Escapes LIKE wildcards so a search for "50%" means the text "50%". */
function likePattern(text: string) {
  return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export type PersonLink = { id: string; fullName: string };

export type TeamSummary = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  /** null if the owner's profile was deleted (hidden by RLS). */
  owner: PersonLink | null;
  squadCount: number;
};

/** A current squad member, with what the squad rows and the mini card need. */
export type SquadMember = {
  personId: string;
  fullName: string;
  nickname: string | null;
  batchYear: number | null;
  photoPath: string | null;
  position: Position;
  jerseyNumber: number | null;
  claimed: boolean;
  cardCutoutPath: string | null;
  cardPhotoMode: "cutout" | "original";
  cardCrop: unknown;
};

export type TeamDetail = Omit<TeamSummary, "squadCount"> & {
  jerseyUrl: string | null;
  captain: PersonLink | null;
  /** Sorted GK → DEF → MID → FWD, then jersey number, then name. */
  squad: SquadMember[];
};

type PersonRow = { id: string; full_name: string } | null;

type MemberRow = {
  jersey_number: number | null;
  people: {
    id: string;
    full_name: string;
    nickname: string | null;
    batch_year: number | null;
    photo_path: string | null;
    account_id: string | null;
    football_profiles: {
      position: Position;
      card_cutout_path: string | null;
      card_photo_mode: "cutout" | "original";
      card_crop: unknown;
    } | null;
  } | null;
};

type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  jersey_path: string | null;
  primary_color: string;
  owner: PersonRow;
  captain: PersonRow;
  team_members: MemberRow[];
};

type TeamListRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  primary_color: string;
  owner: PersonRow;
  team_members: { count: number }[];
};

const TEAM_COLUMNS =
  "id, name, short_name, logo_path, jersey_path, primary_color, " +
  "owner:people!teams_owner_person_id_fkey(id, full_name), " +
  "captain:people!teams_captain_person_id_fkey(id, full_name)";

// Current members only: always paired with `.is("team_members.left_at", null)`.
const SQUAD_COLUMNS =
  "team_members(jersey_number, people!team_members_person_id_fkey(id, full_name, nickname, " +
  "batch_year, photo_path, account_id, " +
  "football_profiles(position, card_cutout_path, card_photo_mode, card_crop)))";

const toLink = (row: PersonRow): PersonLink | null =>
  row ? { id: row.id, fullName: row.full_name } : null;

/**
 * Squad rows → members. Deleted people come back as null (RLS) and are left out; so is anyone
 * without a football profile, which the team functions never let into a squad.
 */
function toSquad(rows: MemberRow[]): SquadMember[] {
  const members: SquadMember[] = [];
  for (const row of rows) {
    const person = row.people;
    const football = person?.football_profiles;
    if (!person || !football) continue;
    members.push({
      personId: person.id,
      fullName: person.full_name,
      nickname: person.nickname,
      batchYear: person.batch_year,
      photoPath: person.photo_path,
      position: football.position,
      jerseyNumber: row.jersey_number,
      claimed: person.account_id !== null,
      cardCutoutPath: football.card_cutout_path,
      cardPhotoMode: football.card_photo_mode,
      cardCrop: football.card_crop,
    });
  }
  return sortSquad(members);
}

function toDetail(row: TeamRow): TeamDetail {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    jerseyUrl: teamImageUrl("team-jerseys", row.jersey_path),
    color: row.primary_color,
    owner: toLink(row.owner),
    captain: toLink(row.captain),
    squad: toSquad(row.team_members),
  };
}

/** All active teams, sorted by name, optionally searched by name (appflow.md 1 `/teams`). */
export async function listActiveTeams({ q }: { q?: string } = {}): Promise<TeamSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("teams")
    .select(
      "id, name, short_name, logo_path, primary_color, " +
        "owner:people!teams_owner_person_id_fkey(id, full_name), team_members(count)",
    )
    .eq("status", "active")
    .is("team_members.left_at", null)
    .order("name")
    .order("id");
  if (q) query = query.ilike("name", likePattern(q));

  const { data, error } = await query.returns<TeamListRow[]>();
  if (error) throw new Error(`Couldn't load teams: ${error.message}`);

  return data.map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    color: row.primary_color,
    owner: toLink(row.owner),
    squadCount: row.team_members[0]?.count ?? 0,
  }));
}

/** One active team with its current squad, or null (unknown, or not active → 404). */
export async function getTeam(id: string): Promise<TeamDetail | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("teams")
    .select(`${TEAM_COLUMNS}, ${SQUAD_COLUMNS}`)
    .eq("id", id)
    .eq("status", "active")
    .is("team_members.left_at", null)
    .returns<TeamRow[]>()
    .maybeSingle();
  if (error) throw new Error(`Couldn't load the team: ${error.message}`);
  return data ? toDetail(data) : null;
}

/** True when the signed-in user is this team's owner or captain, or an admin. */
export async function canManageTeam(teamId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return false;
  const { data, error } = await supabase.rpc("can_manage_team", { p_team_id: teamId });
  if (error) return false;
  return data === true;
}

export type OwnerDetail = {
  id: string;
  fullName: string;
  photoPath: string | null;
  /** True when the owner has a football ID, so his player profile exists. */
  plays: boolean;
  teams: TeamDetail[];
};

/**
 * An owner and his active teams with their squads (appflow.md 10), or null when the person is
 * unknown, deleted, or owns no active team (→ 404, plan.md 2.4 decision).
 */
export async function getOwner(personId: string): Promise<OwnerDetail | null> {
  if (!UUID.test(personId)) return null;
  const supabase = await createClient();
  const [personResult, teamsResult] = await Promise.all([
    supabase
      .from("people")
      .select("id, full_name, photo_path, football_profiles(person_id)")
      .eq("id", personId)
      .maybeSingle(),
    supabase
      .from("teams")
      .select(`${TEAM_COLUMNS}, ${SQUAD_COLUMNS}`)
      .eq("owner_person_id", personId)
      .eq("status", "active")
      .is("team_members.left_at", null)
      .order("name")
      .returns<TeamRow[]>(),
  ]);
  if (personResult.error) {
    throw new Error(`Couldn't load the owner: ${personResult.error.message}`);
  }
  if (teamsResult.error) {
    throw new Error(`Couldn't load the owner's teams: ${teamsResult.error.message}`);
  }
  const person = personResult.data;
  const teams = teamsResult.data;
  if (!person || teams.length === 0) return null;

  return {
    id: person.id,
    fullName: person.full_name,
    photoPath: person.photo_path,
    plays: person.football_profiles !== null,
    teams: teams.map(toDetail),
  };
}
