import "server-only";

import { createClient } from "@/lib/supabase/server";
import { supabaseEnv } from "@/lib/supabase/env";
import { splitPlayerTeams } from "@/lib/utilities/player-teams";
import { sortSquad } from "@/lib/utilities/squad";
import type { Position } from "@/lib/validations/profile";
import type { CardCareer } from "@/features/player-cards/card-stats";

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
  /** The mini card's rating and career totals (step 4.4); missing = NEW and zeros. */
  rating?: number | null;
  career?: CardCareer | null;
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
  if (!data) return null;
  const [team] = await withCardNumbers([toDetail(data)]);
  return team;
}

/** Adds each squad member's rating and career totals for the mini cards (step 4.4). */
async function withCardNumbers(teams: TeamDetail[]): Promise<TeamDetail[]> {
  // loaded on demand: card-data reads people/queries, which reads this module
  const { getCardNumbers, NO_NUMBERS } = await import("@/features/player-cards/card-data");
  const numbers = await getCardNumbers(teams.flatMap((t) => t.squad.map((m) => m.personId)));
  return teams.map((team) => ({
    ...team,
    squad: team.squad.map((member) => {
      const { rating, career } = numbers.get(member.personId) ?? NO_NUMBERS;
      return { ...member, rating, career };
    }),
  }));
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
    teams: await withCardNumbers(teams.map(toDetail)),
  };
}

// ---------------------------------------------------------------------------
// Squad management and "my" pages (plan.md 2.5)
// ---------------------------------------------------------------------------

async function myPersonId(supabase: ServerClient): Promise<string | null> {
  const { data } = await supabase.rpc("my_person_id");
  return data ?? null;
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

export type PendingInvite = {
  id: string;
  createdAt: string;
  person: { id: string; fullName: string; batchYear: number | null; photoPath: string | null };
};

export type ManageRole = { isOwner: boolean; isCaptain: boolean; isAdmin: boolean };

export type ManageTeam = TeamDetail & {
  status: TeamStatus;
  logoPath: string | null;
  jerseyPath: string | null;
  role: ManageRole;
  /** Pending invites, newest first (managers only; RLS). */
  invites: PendingInvite[];
};

type InviteRow = {
  id: string;
  created_at: string;
  people: {
    id: string;
    full_name: string;
    batch_year: number | null;
    photo_path: string | null;
  } | null;
};

/**
 * A team for its manage page (appflow.md 6): any status the caller can read, with his role, or
 * null when it doesn't exist or he can't manage it (→ 404). Pending teams: owner and admin only
 * (plan.md 2.5 decision); a pending team has no squad, so no captain can exist.
 */
export async function getManageTeam(id: string): Promise<ManageTeam | null> {
  if (!UUID.test(id)) return null;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;

  const [teamResult, personId, adminResult] = await Promise.all([
    supabase
      .from("teams")
      .select(`${TEAM_COLUMNS}, status, owner_person_id, captain_person_id, ${SQUAD_COLUMNS}`)
      .eq("id", id)
      .is("team_members.left_at", null)
      .returns<
        (TeamRow & {
          status: TeamStatus;
          owner_person_id: string;
          captain_person_id: string | null;
        })[]
      >()
      .maybeSingle(),
    myPersonId(supabase),
    supabase.rpc("is_admin"),
  ]);
  if (teamResult.error) throw new Error(`Couldn't load the team: ${teamResult.error.message}`);
  const row = teamResult.data;
  if (!row) return null;
  if (row.status !== "active" && row.status !== "pending") return null;

  const role: ManageRole = {
    isOwner: personId !== null && row.owner_person_id === personId,
    isCaptain: personId !== null && row.captain_person_id === personId,
    isAdmin: adminResult.data === true,
  };
  if (!role.isOwner && !role.isCaptain && !role.isAdmin) return null;

  let invites: PendingInvite[] = [];
  if (row.status === "active") {
    const { data, error } = await supabase
      .from("invites")
      .select(
        "id, created_at, people!invites_person_id_fkey(id, full_name, batch_year, photo_path)",
      )
      .eq("team_id", id)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .returns<InviteRow[]>();
    if (error) throw new Error(`Couldn't load the invites: ${error.message}`);
    invites = data.flatMap((invite) =>
      invite.people
        ? [
            {
              id: invite.id,
              createdAt: invite.created_at,
              person: {
                id: invite.people.id,
                fullName: invite.people.full_name,
                batchYear: invite.people.batch_year,
                photoPath: invite.people.photo_path,
              },
            },
          ]
        : [],
    );
  }

  return {
    ...toDetail(row),
    status: row.status,
    logoPath: row.logo_path,
    jerseyPath: row.jersey_path,
    role,
    invites,
  };
}

export type InviteStatus = "pending" | "accepted" | "declined" | "cancelled";

export type MyInvite = {
  id: string;
  status: InviteStatus;
  createdAt: string;
  respondedAt: string | null;
  /** null if the team is no longer public (RLS hides non-active teams). */
  team: {
    id: string;
    name: string;
    shortName: string;
    logoUrl: string | null;
    color: string;
  } | null;
};

/** The signed-in player's invites, pending first, then newest (`/me/invites`). */
export async function getMyInvites(): Promise<MyInvite[]> {
  const supabase = await createClient();
  const personId = await myPersonId(supabase);
  if (!personId) return [];
  const { data, error } = await supabase
    .from("invites")
    .select(
      "id, status, created_at, responded_at, teams(id, name, short_name, logo_path, primary_color)",
    )
    .eq("person_id", personId)
    .order("created_at", { ascending: false })
    .returns<
      {
        id: string;
        status: InviteStatus;
        created_at: string;
        responded_at: string | null;
        teams: {
          id: string;
          name: string;
          short_name: string;
          logo_path: string | null;
          primary_color: string;
        } | null;
      }[]
    >();
  if (error) throw new Error(`Couldn't load your invites: ${error.message}`);

  const invites = data.map((row) => ({
    id: row.id,
    status: row.status,
    createdAt: row.created_at,
    respondedAt: row.responded_at,
    team: row.teams
      ? {
          id: row.teams.id,
          name: row.teams.name,
          shortName: row.teams.short_name,
          logoUrl: teamImageUrl("team-logos", row.teams.logo_path),
          color: row.teams.primary_color,
        }
      : null,
  }));
  // pending first; the query already sorted each group newest first
  return [
    ...invites.filter((invite) => invite.status === "pending"),
    ...invites.filter((invite) => invite.status !== "pending"),
  ];
}

export type MyTeam = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  color: string;
  status: TeamStatus;
  isOwner: boolean;
  isCaptain: boolean;
  squadCount: number;
};

/** Teams the signed-in person owns (any status he can read) or captains (`/me/teams`). */
export async function getMyTeams(): Promise<MyTeam[]> {
  const supabase = await createClient();
  const personId = await myPersonId(supabase);
  if (!personId) return [];
  const { data, error } = await supabase
    .from("teams")
    .select(
      "id, name, short_name, logo_path, primary_color, status, owner_person_id, captain_person_id, team_members(count)",
    )
    .or(`owner_person_id.eq.${personId},captain_person_id.eq.${personId}`)
    .in("status", ["pending", "active"])
    .is("team_members.left_at", null)
    .order("name")
    .returns<
      {
        id: string;
        name: string;
        short_name: string;
        logo_path: string | null;
        primary_color: string;
        status: TeamStatus;
        owner_person_id: string;
        captain_person_id: string | null;
        team_members: { count: number }[];
      }[]
    >();
  if (error) throw new Error(`Couldn't load your teams: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    color: row.primary_color,
    status: row.status,
    isOwner: row.owner_person_id === personId,
    isCaptain: row.captain_person_id === personId,
    squadCount: row.team_members[0]?.count ?? 0,
  }));
}

export type PlayerTeam = {
  id: string;
  name: string;
  shortName: string;
  color: string;
  logoUrl: string | null;
};

type PlayerMembershipRow = {
  left_at: string | null;
  teams: {
    id: string;
    name: string;
    short_name: string;
    primary_color: string;
    logo_path: string | null;
    status: TeamStatus;
  } | null;
};

/**
 * A person's current football team and previous teams (prd.md P1, appflow.md 9), from his
 * memberships. Public data: only active teams count (an admin's RLS would return others too).
 */
export async function getPlayerTeams(
  personId: string,
): Promise<{ current: PlayerTeam | null; previous: PlayerTeam[] }> {
  if (!UUID.test(personId)) return { current: null, previous: [] };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("team_members")
    .select("left_at, teams(id, name, short_name, primary_color, logo_path, status)")
    .eq("person_id", personId)
    .eq("sport", "football")
    .returns<PlayerMembershipRow[]>();
  if (error) throw new Error(`Couldn't load the player's teams: ${error.message}`);

  return splitPlayerTeams(
    data.map((row) => ({
      leftAt: row.left_at,
      team:
        row.teams && row.teams.status === "active"
          ? {
              id: row.teams.id,
              name: row.teams.name,
              shortName: row.teams.short_name,
              color: row.teams.primary_color,
              logoUrl: teamImageUrl("team-logos", row.teams.logo_path),
            }
          : null,
    })),
  );
}
