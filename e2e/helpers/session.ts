import { execSync } from "node:child_process";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";

import type { BrowserContext } from "@playwright/test";

// Signed-in e2e tests (plan.md 1.5, D8). Google can't be automated, so this creates a test user in
// LOCAL Supabase and gives the browser a valid session cookie for it.
// - Only ever talks to 127.0.0.1 / localhost: it refuses anything else, so it can't touch the cloud.
// - Uses the local stack's own keys from `supabase status` (never .env or the cloud keys).
// - The access token is signed with the local HS256 JWT secret and has no session_id claim:
//   local Supabase accepts that for both Auth and the database (RLS sees the user as usual).

type LocalStack = { api: string; secretKey: string; jwtSecret: string };

let stack: LocalStack | null = null;

function localStack(): LocalStack {
  if (stack) return stack;
  const out = execSync("pnpm -s supabase status -o env", {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const read = (key: string) => out.match(new RegExp(`^${key}="?([^"\\n]*)"?`, "m"))?.[1] ?? "";
  const api = read("API_URL");
  const host = new URL(api).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") {
    throw new Error(`e2e session helper only works against local Supabase, not ${host}`);
  }
  stack = { api, secretKey: read("SECRET_KEY"), jwtSecret: read("JWT_SECRET") };
  if (!stack.secretKey || !stack.jwtSecret)
    throw new Error("Local Supabase isn't running (pnpm db:start).");
  return stack;
}

async function admin(path: string, init: RequestInit = {}) {
  const { api, secretKey } = localStack();
  const response = await fetch(`${api}${path}`, {
    ...init,
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      "content-type": "application/json",
      ...init.headers,
    },
  });
  if (!response.ok)
    throw new Error(
      `${init.method ?? "GET"} ${path} → ${response.status} ${await response.text()}`,
    );
  const text = await response.text();
  return text ? JSON.parse(text) : null; // 201/204 with return=minimal have no body
}

export type TestUser = { id: string; email: string; fullName: string };

/**
 * Runs SQL as postgres inside the LOCAL database container (step 3.4). Only for cleanup the
 * API can't do: a tournament whose matches have been played can't be unpublished or deleted
 * (the step 3.3 rules), so its rows are removed with triggers switched off for that session.
 */
function localSql(query: string) {
  localStack(); // refuses anything but local Supabase
  execSync("docker exec -i supabase_db_bbhsaaft psql -U postgres -v ON_ERROR_STOP=1 -q", {
    input: query,
    stdio: ["pipe", "ignore", "pipe"],
  });
}

/** Creates a local user (the sign-up trigger makes its accounts row, as for a real sign-up). */
export async function createTestUser(fullName = "E2E Player"): Promise<TestUser> {
  const email = `e2e-${crypto.randomUUID()}@example.com`;
  const user = (await admin("/auth/v1/admin/users", {
    method: "POST",
    body: JSON.stringify({ email, email_confirm: true, user_metadata: { full_name: fullName } }),
  })) as { id: string };
  return { id: user.id, email, fullName };
}

/** Gives the browser context a signed-in session for the user. */
export async function signInAs(context: BrowserContext, user: TestUser) {
  const { api, jwtSecret } = localStack();
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "HS256", typ: "JWT" });
  const payload = encode({
    sub: user.id,
    role: "authenticated",
    aud: "authenticated",
    email: user.email,
    iat: now,
    exp: now + 3600,
    aal: "aal1",
    is_anonymous: false,
  });
  const signature = crypto
    .createHmac("sha256", jwtSecret)
    .update(`${header}.${payload}`)
    .digest("base64url");

  const session = {
    access_token: `${header}.${payload}.${signature}`,
    refresh_token: "e2e-no-refresh",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: now + 3600,
    user: { id: user.id, aud: "authenticated", role: "authenticated", email: user.email },
  };
  // @supabase/ssr cookie: sb-<first part of the Supabase host>-auth-token = "base64-" + base64url(JSON)
  const name = `sb-${new URL(api).hostname.split(".")[0]}-auth-token`;
  await context.addCookies([
    {
      name,
      value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`,
      domain: "localhost",
      path: "/",
      sameSite: "Lax",
    },
  ]);
}

/** Blocks the account as an admin would (blocked_reason = an admin's free text). */
export async function blockAccount(user: TestUser, reason = "e2e: blocked by an admin") {
  await admin(`/rest/v1/accounts?id=eq.${user.id}`, {
    method: "PATCH",
    body: JSON.stringify({
      status: "blocked",
      blocked_reason: reason,
      blocked_at: new Date().toISOString(),
    }),
    headers: { Prefer: "return=minimal" },
  });
}

/** Removes the accounts row, as if the sign-up trigger had failed (schema.md 4.1). */
export async function deleteAccountRow(user: TestUser) {
  await admin(`/rest/v1/accounts?id=eq.${user.id}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

/**
 * The user's own person plus the unclaimed people they created as an admin (step 2.3: a new
 * unclaimed owner made with admin_create_person).
 */
async function testPeopleOf(user: TestUser): Promise<string[]> {
  const people = (await admin(
    `/rest/v1/people?or=(account_id.eq.${user.id},and(created_by.eq.${user.id},account_id.is.null))&select=id`,
  )) as { id: string }[];
  return (people ?? []).map((p) => p.id);
}

/**
 * Removes the teams the user registered (2.2), reviewed or created as an admin (2.3), or that their
 * test people own, with their images, so the people can go.
 */
export async function deleteTestTeams(user: TestUser) {
  const people = await testPeopleOf(user);
  const filters = [`requested_by.eq.${user.id}`, `reviewed_by.eq.${user.id}`];
  if (people.length) filters.push(`owner_person_id.in.(${people.join(",")})`);
  const teams = (await admin(`/rest/v1/teams?or=(${filters.join(",")})&select=id`)) as {
    id: string;
  }[];
  if (!teams || teams.length === 0) return;
  const { api, secretKey } = localStack();
  for (const bucket of ["team-logos", "team-jerseys"]) {
    for (const team of teams) {
      const listed = await fetch(`${api}/storage/v1/object/list/${bucket}`, {
        method: "POST",
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ prefix: team.id }),
      });
      const files = listed.ok ? ((await listed.json()) as { name: string }[]) : [];
      if (files.length === 0) continue;
      await fetch(`${api}/storage/v1/object/${bucket}`, {
        method: "DELETE",
        headers: {
          apikey: secretKey,
          Authorization: `Bearer ${secretKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ prefixes: files.map((f) => `${team.id}/${f.name}`) }),
      });
    }
  }
  const ids = teams.map((t) => t.id).join(",");
  // invites (2.5) point at the team, so they go first
  await admin(`/rest/v1/invites?team_id=in.(${ids})`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  await admin(`/rest/v1/team_members?team_id=in.(${ids})`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  await admin(`/rest/v1/teams?id=in.(${ids})`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

/**
 * Removes the tournaments the user created as an admin (3.3), with their pictures. A published one
 * goes back to draft first (only drafts can be deleted, and their fixtures go with them); this
 * works while none of its matches has started.
 */
export async function deleteTestTournaments(user: TestUser) {
  const tournaments = (await admin(
    `/rest/v1/tournaments?created_by=eq.${user.id}&select=id,status`,
  )) as { id: string; status: string }[];
  if (!tournaments || tournaments.length === 0) return;
  const { api, secretKey } = localStack();
  const headers = {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    "content-type": "application/json",
  };
  for (const tournament of tournaments) {
    const listed = await fetch(`${api}/storage/v1/object/list/tournament-media`, {
      method: "POST",
      headers,
      body: JSON.stringify({ prefix: tournament.id }),
    });
    const files = listed.ok ? ((await listed.json()) as { name: string }[]) : [];
    if (files.length) {
      await fetch(`${api}/storage/v1/object/tournament-media`, {
        method: "DELETE",
        headers,
        body: JSON.stringify({ prefixes: files.map((f) => `${tournament.id}/${f.name}`) }),
      });
    }
    if (tournament.status === "live" || tournament.status === "completed") {
      // played matches: remove everything explicitly, triggers (and their cascades) off
      const t = tournament.id.replace(/[^0-9a-f-]/g, "");
      const matches = `select id from public.matches where tournament_id = '${t}'`;
      localSql(`
        set session_replication_role = replica;
        delete from public.match_events where match_id in (${matches});
        delete from public.match_awards where match_id in (${matches});
        delete from public.match_player_stats where match_id in (${matches});
        delete from public.match_lineups where match_id in (${matches});
        delete from public.match_team_sheets where match_id in (${matches});
        delete from public.matches where tournament_id = '${t}';
        delete from public.group_teams where group_id in (select g.id from public.groups g join public.stages s on s.id = g.stage_id where s.tournament_id = '${t}');
        delete from public.groups where stage_id in (select id from public.stages where tournament_id = '${t}');
        delete from public.stages where tournament_id = '${t}';
        delete from public.tournament_awards where tournament_id = '${t}';
        delete from public.tournament_teams where tournament_id = '${t}';
        delete from public.tournaments where id = '${t}';
      `);
      continue;
    }
    if (tournament.status === "upcoming") {
      await admin(`/rest/v1/tournaments?id=eq.${tournament.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "draft" }),
        headers: { Prefer: "return=minimal" },
      });
    }
    await admin(`/rest/v1/tournaments?id=eq.${tournament.id}`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }
}

/** Deletes the test user and the profiles it created, so test players don't pile up. */
export async function deleteTestUser(user: TestUser) {
  // tournaments first: their entries point at the test teams
  await deleteTestTournaments(user);
  await deleteTestTeams(user);
  const people = await testPeopleOf(user);
  if (people.length) {
    // squads the user's people joined, invites to them, and captaincies of other teams (2.5)
    const list = people.join(",");
    await admin(`/rest/v1/teams?captain_person_id=in.(${list})`, {
      method: "PATCH",
      body: JSON.stringify({ captain_person_id: null }),
      headers: { Prefer: "return=minimal" },
    });
    await admin(`/rest/v1/invites?person_id=in.(${list})`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    await admin(`/rest/v1/team_members?person_id=in.(${list})`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
    await admin(`/rest/v1/people?id=in.(${people.join(",")})`, {
      method: "DELETE",
      headers: { Prefer: "return=minimal" },
    });
  }
  // a moderation test may have blocklisted the email (step 1.8)
  await admin(`/rest/v1/blocked_emails?email=eq.${encodeURIComponent(user.email.toLowerCase())}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  await admin(`/auth/v1/admin/users/${user.id}`, { method: "DELETE" });
}

/** Makes the user an admin (as supabase/snippets/make-admin.sql does by hand). */
export async function makeAdmin(user: TestUser) {
  await admin(`/rest/v1/accounts?id=eq.${user.id}`, {
    method: "PATCH",
    body: JSON.stringify({ is_admin: true }),
    headers: { Prefer: "return=minimal" },
  });
}

/**
 * Gives the user a football ID (person + football profile), optionally with a card photo
 * uploaded to Storage. Returns the person id. Faster than going through onboarding.
 */
export async function createPlayerFor(
  user: TestUser,
  options: { position?: string; photo?: Buffer } = {},
): Promise<string> {
  const [person] = (await admin("/rest/v1/people", {
    method: "POST",
    body: JSON.stringify({ account_id: user.id, full_name: user.fullName, created_by: user.id }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  const id = person!.id;
  await admin("/rest/v1/football_profiles", {
    method: "POST",
    body: JSON.stringify({ person_id: id, position: options.position ?? "MID" }),
    headers: { Prefer: "return=minimal" },
  });
  if (options.photo) {
    const path = `${id}/${crypto.randomUUID()}.webp`;
    const { api, secretKey } = localStack();
    const upload = await fetch(`${api}/storage/v1/object/avatars/${path}`, {
      method: "POST",
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        "content-type": "image/webp",
      },
      body: new Uint8Array(options.photo),
    });
    if (!upload.ok) throw new Error(`photo upload → ${upload.status} ${await upload.text()}`);
    await admin(`/rest/v1/people?id=eq.${id}`, {
      method: "PATCH",
      body: JSON.stringify({ photo_path: path }),
      headers: { Prefer: "return=minimal" },
    });
  }
  return id;
}

/** Files in the person's avatars folder (to check photos were deleted). */
export async function photoFiles(personId: string): Promise<string[]> {
  const files = (await admin("/storage/v1/object/list/avatars", {
    method: "POST",
    body: JSON.stringify({ prefix: `${personId}/`, limit: 100 }),
  })) as { name: string }[];
  return files.map((file) => file.name);
}

/** The account's status and the person rows still linked to it (read with the secret key). */
export async function accountState(user: TestUser) {
  const [account] = (await admin(
    `/rest/v1/accounts?id=eq.${user.id}&select=status,blocked_reason`,
  )) as { status: string; blocked_reason: string | null }[];
  const blocked = (await admin(
    `/rest/v1/blocked_emails?email=eq.${encodeURIComponent(user.email.toLowerCase())}&select=email`,
  )) as unknown[];
  return {
    status: account?.status,
    blockedReason: account?.blocked_reason,
    blocklisted: blocked.length > 0,
  };
}

/** Deletes a person row by id (for profiles a test unlinked from its user). */
export async function deletePerson(personId: string) {
  await admin(`/rest/v1/people?id=eq.${personId}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
}

/** A pending team registered by the user (as register_team would make it), for the admin queue. */
export async function createPendingTeamFor(
  user: TestUser,
  ownerPersonId: string,
  name: string,
  shortName = "TST",
): Promise<string> {
  const [team] = (await admin("/rest/v1/teams", {
    method: "POST",
    body: JSON.stringify({
      name,
      short_name: shortName,
      owner_person_id: ownerPersonId,
      requested_by: user.id,
      status: "pending",
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  return team!.id;
}

/** A team's status, reject reason and owner (read with the secret key), or null. */
export async function teamByName(name: string) {
  const [team] = (await admin(
    `/rest/v1/teams?name=eq.${encodeURIComponent(name)}&select=id,status,reject_reason,requested_by,owner_person_id,owner:people!teams_owner_person_id_fkey(full_name,batch_year,account_id)`,
  )) as {
    id: string;
    status: string;
    reject_reason: string | null;
    requested_by: string | null;
    owner_person_id: string;
    owner: { full_name: string; batch_year: number | null; account_id: string | null };
  }[];
  return team ?? null;
}

// ---------------------------------------------------------------------------------------------
// Squads (step 2.5). Written with the secret key, as the team functions would leave them.

/** An active team owned by the person (as admin_create_team or an approval would leave it). */
export async function createActiveTeamFor(
  ownerPersonId: string,
  name: string,
  shortName = "TST",
): Promise<string> {
  const [team] = (await admin("/rest/v1/teams", {
    method: "POST",
    body: JSON.stringify({
      name,
      short_name: shortName,
      owner_person_id: ownerPersonId,
      status: "active",
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  return team!.id;
}

/** Puts the person in the team's current squad. */
export async function addMember(
  teamId: string,
  personId: string,
  jerseyNumber: number | null = null,
) {
  await admin("/rest/v1/team_members", {
    method: "POST",
    body: JSON.stringify({ team_id: teamId, person_id: personId, jersey_number: jerseyNumber }),
    headers: { Prefer: "return=minimal" },
  });
}

/** Makes the person (a current member) the team's captain. */
export async function setTeamCaptain(teamId: string, personId: string | null) {
  await admin(`/rest/v1/teams?id=eq.${teamId}`, {
    method: "PATCH",
    body: JSON.stringify({ captain_person_id: personId }),
    headers: { Prefer: "return=minimal" },
  });
}

/** The team's memberships, current and ended (read with the secret key). */
export async function teamMembers(teamId: string) {
  return (await admin(
    `/rest/v1/team_members?team_id=eq.${teamId}&select=person_id,jersey_number,left_at,end_reason,people(full_name,account_id,batch_year)`,
  )) as {
    person_id: string;
    jersey_number: number | null;
    left_at: string | null;
    end_reason: string | null;
    people: { full_name: string; account_id: string | null; batch_year: number | null };
  }[];
}

/** The team's captain and invites (read with the secret key). */
export async function teamState(teamId: string) {
  const [team] = (await admin(
    `/rest/v1/teams?id=eq.${teamId}&select=captain_person_id,name,logo_path,invites(person_id,status)`,
  )) as {
    captain_person_id: string | null;
    name: string;
    logo_path: string | null;
    invites: { person_id: string; status: string }[];
  }[];
  return team!;
}

/** A pending invite from the team to the person (as invite_player would make it). */
export async function createInvite(teamId: string, personId: string): Promise<string> {
  const [invite] = (await admin("/rest/v1/invites", {
    method: "POST",
    body: JSON.stringify({ team_id: teamId, person_id: personId }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  return invite!.id;
}

// Match console (step 3.4). Written with the secret key, as the builder would leave them.

/** An unclaimed player with a football profile, created by `creator` (so its cleanup removes it). */
export async function createUnclaimedPlayer(
  creator: TestUser,
  fullName: string,
  position: "GK" | "DEF" | "MID" | "FWD",
): Promise<string> {
  const [person] = (await admin("/rest/v1/people", {
    method: "POST",
    body: JSON.stringify({ full_name: fullName, created_by: creator.id }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  await admin("/rest/v1/football_profiles", {
    method: "POST",
    body: JSON.stringify({ person_id: person!.id, position }),
    headers: { Prefer: "return=minimal" },
  });
  return person!.id;
}

/**
 * A published knockout tournament made by `creator`: a semi-final between the two teams, kicking
 * off now, whose winner goes to a final (both teams TBD) as the home team. Players on the field
 * and squad size are small so a sheet is quick to type.
 */
export async function createKnockoutTournament(
  creator: TestUser,
  name: string,
  homeTeamId: string,
  awayTeamId: string,
  settings: { playersOnField: number; squadSize: number } = { playersOnField: 3, squadSize: 5 },
): Promise<{ tournamentId: string; semiId: string; finalId: string }> {
  const slug = `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;
  const [tournament] = (await admin("/rest/v1/tournaments", {
    method: "POST",
    body: JSON.stringify({
      name,
      slug,
      season_year: 2026,
      status: "upcoming",
      players_on_field: settings.playersOnField,
      squad_size: settings.squadSize,
      created_by: creator.id,
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  const tournamentId = tournament!.id;
  await admin("/rest/v1/tournament_teams", {
    method: "POST",
    body: JSON.stringify([
      { tournament_id: tournamentId, team_id: homeTeamId },
      { tournament_id: tournamentId, team_id: awayTeamId },
    ]),
    headers: { Prefer: "return=minimal" },
  });
  const [stage] = (await admin("/rest/v1/stages", {
    method: "POST",
    body: JSON.stringify({
      tournament_id: tournamentId,
      name: "Knockouts",
      type: "knockout",
      order_no: 1,
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  const [final] = (await admin("/rest/v1/matches", {
    method: "POST",
    body: JSON.stringify({
      tournament_id: tournamentId,
      stage_id: stage!.id,
      round_no: 2,
      round_label: "Final",
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  const [semi] = (await admin("/rest/v1/matches", {
    method: "POST",
    body: JSON.stringify({
      tournament_id: tournamentId,
      stage_id: stage!.id,
      round_no: 1,
      round_label: "Semi-final 1",
      home_team_id: homeTeamId,
      away_team_id: awayTeamId,
      kickoff_at: new Date().toISOString(),
      next_match_id: final!.id,
      next_match_side: "home",
    }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  return { tournamentId, semiId: semi!.id, finalId: final!.id };
}

/** A match's teams, status and score (to check the knockout advance). */
export async function matchState(matchId: string) {
  const [row] = (await admin(
    `/rest/v1/matches?id=eq.${matchId}&select=status,home_team_id,away_team_id,home_score,away_score,home_pens,away_pens,winner_team_id`,
  )) as {
    status: string;
    home_team_id: string | null;
    away_team_id: string | null;
    home_score: number;
    away_score: number;
    home_pens: number | null;
    away_pens: number | null;
    winner_team_id: string | null;
  }[];
  return row!;
}

/** A match's events, oldest first (to check queued writes landed exactly once, step 3.5). */
export async function matchEvents(matchId: string) {
  return (await admin(
    `/rest/v1/match_events?match_id=eq.${matchId}&select=id,type,team_id,person_id,minute&order=created_at`,
  )) as { id: string; type: string; team_id: string; person_id: string; minute: number | null }[];
}

/** A draft tournament made by `creator` (never public; step 3.6). */
export async function createDraftTournament(creator: TestUser, name: string, slug: string) {
  const [row] = (await admin("/rest/v1/tournaments", {
    method: "POST",
    body: JSON.stringify({ name, slug, season_year: 2026, created_by: creator.id }),
    headers: { Prefer: "return=representation" },
  })) as { id: string }[];
  return row!.id;
}

/** Runs a SQL file from the repo as postgres in the LOCAL database (Gate 3 setup and cleanup). */
export function runLocalSqlFile(path: string) {
  localSql(readFileSync(path, "utf8"));
}

/** Runs SQL as postgres in the LOCAL database (Gate 4 plays Gate 3 through the match functions). */
export function runLocalSql(query: string) {
  localSql(query);
}

/** A read-only REST query with the local secret key, e.g. `v_standings?group_id=eq.…` (Gate 4). */
export async function localRead<T>(path: string): Promise<T> {
  return (await admin(`/rest/v1/${path}`)) as T;
}

/** Files in the person's generated-cards folder (the step 4.5 cache: `{version}-story.png`, …). */
export async function generatedCardFiles(personId: string): Promise<string[]> {
  const files = (await admin("/storage/v1/object/list/generated-cards", {
    method: "POST",
    body: JSON.stringify({ prefix: `${personId}/`, limit: 100 }),
  })) as { name: string }[];
  return files.map((file) => file.name).sort();
}

/** Empties the people's generated-cards folders (cleanup after a rehearsal). */
export async function removeGeneratedCards(personIds: string[]) {
  const paths: string[] = [];
  for (const personId of personIds) {
    for (const name of await generatedCardFiles(personId)) paths.push(`${personId}/${name}`);
  }
  if (paths.length) {
    await admin("/storage/v1/object/generated-cards", {
      method: "DELETE",
      body: JSON.stringify({ prefixes: paths }),
    });
  }
}
