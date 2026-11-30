import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { accountAccess, type AccountAccess } from "@/features/authentication/account-status";
import type { Database } from "@/types/database";

import { supabaseEnv } from "./env";

// "Cached briefly" (teckstack.md 9): the account check is remembered for 60 s in an httpOnly
// cookie. It only decides which screen to show; RLS (is_active()) is the real guard.
const STATUS_COOKIE = "legacy-account-status";
const STATUS_TTL_SECONDS = 60;

type CachedStatus = { uid: string; access: AccountAccess; exp: number };

function readCachedStatus(request: NextRequest, uid: string): AccountAccess | null {
  const raw = request.cookies.get(STATUS_COOKIE)?.value;
  if (!raw) return null;
  try {
    const cached = JSON.parse(raw) as CachedStatus;
    if (cached.uid !== uid || cached.exp < Date.now()) return null;
    return cached.access;
  } catch {
    return null;
  }
}

/**
 * Refreshes the Supabase session on every request and signs out blocked accounts
 * (or logins without an accounts row), sending them to /login?blocked=<reason>.
 * Visitors who aren't signed in pass straight through: public pages need no login.
 */
export async function updateSession(request: NextRequest) {
  const { url, publishableKey } = supabaseEnv();
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // Don't run code between creating the client and getClaims(): it refreshes the session.
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub;
  if (!uid) return response;

  let access = readCachedStatus(request, uid);
  if (!access) {
    const { data: row, error } = await supabase
      .from("accounts")
      .select("status, blocked_reason")
      .eq("id", uid)
      .maybeSingle();
    // A failed lookup (network, outage) isn't treated as blocked; RLS still protects writes.
    if (error) return response;
    access = accountAccess(row);
    const cached: CachedStatus = { uid, access, exp: Date.now() + STATUS_TTL_SECONDS * 1000 };
    response.cookies.set(STATUS_COOKIE, JSON.stringify(cached), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: STATUS_TTL_SECONDS,
    });
  }

  if (access.ok) return response;

  // Blocked: sign out (clears the auth cookies through setAll) and show the blocked screen.
  await supabase.auth.signOut({ scope: "local" });
  const redirect = NextResponse.redirect(new URL(`/login?blocked=${access.reason}`, request.url));
  for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
  redirect.cookies.delete(STATUS_COOKIE);
  return redirect;
}

export { STATUS_COOKIE };
