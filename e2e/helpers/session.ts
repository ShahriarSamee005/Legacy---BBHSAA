import { execSync } from "node:child_process";
import crypto from "node:crypto";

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
  return response.status === 204 ? null : response.json();
}

export type TestUser = { id: string; email: string; fullName: string };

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

/** Deletes the test user and the profile it created, so test players don't pile up. */
export async function deleteTestUser(user: TestUser) {
  await admin(`/rest/v1/people?account_id=eq.${user.id}`, {
    method: "DELETE",
    headers: { Prefer: "return=minimal" },
  });
  await admin(`/auth/v1/admin/users/${user.id}`, { method: "DELETE" });
}
