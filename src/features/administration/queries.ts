import "server-only";

import { cache } from "react";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import type { Position } from "@/lib/validations/profile";
import type { TeamStatusValue } from "@/lib/validations/team";

// Admin reads (appflow.md 1 /admin, /admin/teams, /admin/people, /admin/blocked). RLS lets admins read
// account emails and the blocklist; deleted profiles stay hidden (schema.md 7), so the blocked
// list comes from admin_blocked_list().

/** True when the signed-in user is an active admin (is_admin() in the database). */
export const isAdmin = cache(async (): Promise<boolean> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("is_admin");
  return data === true;
});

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

export type AdminCounts = { pendingTeams: number };

/** Counts for the /admin tiles (design.md 11.4). Claims, reports and matches come later. */
export async function getAdminCounts(): Promise<AdminCounts> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("teams")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  if (error) throw new Error("Couldn't load the admin counts.");
  return { pendingTeams: count ?? 0 };
}

export type AdminTeam = {
  id: string;
  name: string;
  shortName: string;
  logoUrl: string | null;
  jerseyUrl: string | null;
  primaryColor: string;
  status: TeamStatusValue;
  rejectReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  /** true = registered by its owner (appflow.md 4a); false = created by an admin (4b) */
  selfRegistered: boolean;
  owner: {
    id: string;
    fullName: string;
    batchYear: number | null;
    photoUrl: string | null;
    claimed: boolean;
    /** unclaimed owners made with admin_create_person have no football profile */
    hasFootballId: boolean;
  } | null;
};

type TeamRow = {
  id: string;
  name: string;
  short_name: string;
  logo_path: string | null;
  jersey_path: string | null;
  primary_color: string;
  status: TeamStatusValue;
  reject_reason: string | null;
  created_at: string;
  reviewed_at: string | null;
  requested_by: string | null;
  owner: {
    id: string;
    full_name: string;
    batch_year: number | null;
    photo_path: string | null;
    account_id: string | null;
    football_profiles: { person_id: string } | null;
  } | null;
};

const TEAM_COLUMNS =
  "id, name, short_name, logo_path, jersey_path, primary_color, status, reject_reason, created_at, reviewed_at, requested_by, owner:people!teams_owner_person_id_fkey(id, full_name, batch_year, photo_path, account_id, football_profiles(person_id))";

export const ADMIN_TEAMS_LIMIT = 100;

/**
 * Teams for /admin and /admin/teams (RLS: admins read every status). Pending teams oldest first
 * (a queue); otherwise A–Z.
 */
export async function getAdminTeams(status?: TeamStatusValue): Promise<AdminTeam[]> {
  const supabase = await createClient();
  let query = supabase.from("teams").select(TEAM_COLUMNS).limit(ADMIN_TEAMS_LIMIT);
  if (status) query = query.eq("status", status);
  query =
    status === "pending"
      ? query.order("created_at", { ascending: true })
      : query.order("name", { ascending: true });

  const { data, error } = await query.returns<TeamRow[]>();
  if (error) throw new Error(`Couldn't load teams: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    logoUrl: teamImageUrl("team-logos", row.logo_path),
    jerseyUrl: teamImageUrl("team-jerseys", row.jersey_path),
    primaryColor: row.primary_color,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
    reviewedAt: row.reviewed_at,
    selfRegistered: row.requested_by !== null,
    owner: row.owner
      ? {
          id: row.owner.id,
          fullName: row.owner.full_name,
          batchYear: row.owner.batch_year,
          photoUrl: avatarUrl(row.owner.photo_path),
          claimed: row.owner.account_id !== null,
          hasFootballId: row.owner.football_profiles !== null,
        }
      : null,
  }));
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

export type TodaysMatch = {
  id: string;
  status: "scheduled" | "live" | "finished";
  kickoffAt: string | null;
  homeScore: number;
  awayScore: number;
  roundLabel: string | null;
  tournamentName: string;
  home: { name: string; shortName: string; logoUrl: string | null; color: string } | null;
  away: { name: string; shortName: string; logoUrl: string | null; color: string } | null;
};

type TodaysTeamRow = {
  name: string;
  short_name: string;
  logo_path: string | null;
  primary_color: string;
} | null;

/** Start and end of today in the app's timezone (schema.md principle 7: Asia/Dhaka, UTC+6). */
function dhakaToday(now = new Date()): { start: string; end: string } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(now);
  const start = new Date(`${day}T00:00:00+06:00`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

/**
 * Today's matches for the admin home (appflow.md 12; design.md 11.4; step 3.4): every live match,
 * and the matches that kick off today (Bangladesh time) unless cancelled. Live first, then by
 * kickoff.
 */
export async function getTodaysMatches(): Promise<TodaysMatch[]> {
  const supabase = await createClient();
  const { start, end } = dhakaToday();
  const team = "name, short_name, logo_path, primary_color";
  const { data, error } = await supabase
    .from("matches")
    .select(
      `id, status, kickoff_at, home_score, away_score, round_label, tournament:tournaments(name), home:teams!matches_home_team_id_fkey(${team}), away:teams!matches_away_team_id_fkey(${team})`,
    )
    .or(`status.eq.live,and(kickoff_at.gte.${start},kickoff_at.lt.${end})`)
    .neq("status", "cancelled")
    .order("kickoff_at", { ascending: true, nullsFirst: false })
    .limit(30)
    .returns<
      {
        id: string;
        status: "scheduled" | "live" | "finished";
        kickoff_at: string | null;
        home_score: number;
        away_score: number;
        round_label: string | null;
        tournament: { name: string } | null;
        home: TodaysTeamRow;
        away: TodaysTeamRow;
      }[]
    >();
  if (error) throw new Error(`Couldn't load today's matches: ${error.message}`);
  const toTeam = (row: TodaysTeamRow) =>
    row
      ? {
          name: row.name,
          shortName: row.short_name,
          logoUrl: teamImageUrl("team-logos", row.logo_path),
          color: row.primary_color,
        }
      : null;
  return data
    .map((row) => ({
      id: row.id,
      status: row.status,
      kickoffAt: row.kickoff_at,
      homeScore: row.home_score,
      awayScore: row.away_score,
      roundLabel: row.round_label,
      tournamentName: row.tournament?.name ?? "",
      home: toTeam(row.home),
      away: toTeam(row.away),
    }))
    .sort((a, b) => Number(b.status === "live") - Number(a.status === "live"));
}
