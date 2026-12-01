"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { avatarUrl } from "@/features/people/queries";
import { teamImageUrl } from "@/features/teams/queries";
import { createClient } from "@/lib/supabase/server";
import {
  createFootballIdSchema,
  updateProfileSchema,
  type ProfileFormValues,
} from "@/lib/validations/profile";

// Server actions for the football ID (appflow.md 2) and /me. Input is checked again here; the
// database functions check it a last time and are the only way to write (schema.md principle 6).

export type ProfileFieldErrors = Partial<Record<keyof ProfileFormValues, string>>;
export type ProfileActionResult =
  { ok: true } | { ok: false; fieldErrors?: ProfileFieldErrors; formError?: string };

type DbError = { code?: string; message: string };

function fieldErrorsFrom(issues: { path: PropertyKey[]; message: string }[]): ProfileFieldErrors {
  const errors: ProfileFieldErrors = {};
  for (const issue of issues) {
    const field = issue.path[0] as keyof ProfileFormValues;
    errors[field] ??= issue.message;
  }
  return errors;
}

/** Turns a database error into a message next to the right field, or a form-level message. */
function fromDbError(error: DbError): ProfileActionResult {
  const text = error.message;
  if (error.code === "42501") return { ok: false, formError: "Your account can't make changes." };
  if (error.code === "23505") return { ok: false, formError: "You already have a football ID." };
  if (error.code === "22023" || error.code === "23514") {
    if (/full.?name|full_name/i.test(text)) return { ok: false, fieldErrors: { fullName: text } };
    if (/batch/i.test(text)) return { ok: false, fieldErrors: { batchYear: text } };
    if (/position/i.test(text)) return { ok: false, fieldErrors: { position: text } };
    if (/phone/i.test(text))
      return { ok: false, fieldErrors: { phone: "That phone number isn't valid." } };
    if (/nickname/i.test(text))
      return { ok: false, fieldErrors: { nickname: "That nickname is too long." } };
    if (/bio/i.test(text)) return { ok: false, fieldErrors: { bio: "That bio is too long." } };
  }
  return { ok: false, formError: "Something went wrong. Please try again." };
}

/**
 * Optional arguments are sent as null when empty. The generated types can't express nullable
 * function arguments, but the database functions treat null (and "") as "leave empty".
 */
const nullable = <T>(value: T | null) => value as T;

/** Onboarding: create the caller's football ID, then go on to the card photo step. */
export async function createFootballId(values: ProfileFormValues): Promise<ProfileActionResult> {
  const parsed = createFootballIdSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_football_id", {
    p_full_name: input.fullName,
    p_nickname: nullable(input.nickname),
    p_batch_year: nullable(input.batchYear),
    p_position: input.position,
    p_phone: nullable(input.phone),
  });

  if (error) {
    if (error.code === "23505") redirect("/me"); // already has one: nothing to create
    return fromDbError(error);
  }

  revalidatePath("/players");
  // step 3: the card photo (appflow.md 2); it can be skipped
  redirect("/onboarding?step=photo");
}

/** /me: save every field at once (schema.md 6 update_my_profile). */
export async function updateMyProfile(values: ProfileFormValues): Promise<ProfileActionResult> {
  const parsed = updateProfileSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: fieldErrorsFrom(parsed.error.issues) };

  const input = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_my_profile", {
    p_full_name: input.fullName,
    p_nickname: nullable(input.nickname),
    p_batch_year: nullable(input.batchYear),
    p_position: input.position,
    p_bio: nullable(input.bio),
    p_phone: nullable(input.phone),
  });
  if (error) return fromDbError(error);

  revalidatePath("/me");
  revalidatePath("/players", "layout");
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// PersonSearch (design.md 10.6): name search for the admin's owner picker (appflow.md 4b) and the
// onboarding claim search (appflow.md 2: unclaimed only, optional batch; step 2.6). Reads only
// public columns through the caller's client, so RLS hides deleted profiles; phone numbers are
// never read.

export type PersonSearchResult = {
  id: string;
  fullName: string;
  batchYear: number | null;
  photoUrl: string | null;
  claimed: boolean;
  /** false = no football profile yet (an unclaimed owner); claiming it asks for a position */
  hasFootballProfile: boolean;
  /** the team he currently plays football for, if any */
  team: { name: string; shortName: string; primaryColor: string; logoUrl: string | null } | null;
};

// "use server" files may only export async functions; PersonSearch keeps the same minimum.
const PERSON_SEARCH_MIN = 2;
const PERSON_SEARCH_LIMIT = 10;

type SearchRow = {
  id: string;
  full_name: string;
  batch_year: number | null;
  photo_path: string | null;
  account_id: string | null;
  football_profiles: { person_id: string } | null;
  team_members: {
    left_at: string | null;
    teams: {
      name: string;
      short_name: string;
      primary_color: string;
      logo_path: string | null;
    } | null;
  }[];
};

export type PersonSearchOptions = {
  /** only profiles nobody has claimed (the onboarding claim search) */
  unclaimedOnly?: boolean;
  /** only this school batch */
  batch?: number | null;
};

export async function searchPeople(
  query: string,
  options: PersonSearchOptions = {},
): Promise<PersonSearchResult[]> {
  const term = typeof query === "string" ? query.trim().slice(0, 80) : "";
  if (term.length < PERSON_SEARCH_MIN) return [];
  const batch = Number.isInteger(options?.batch) ? (options.batch as number) : null;

  const supabase = await createClient();
  let search = supabase
    .from("people")
    .select(
      "id, full_name, batch_year, photo_path, account_id, football_profiles(person_id), team_members(left_at, teams(name, short_name, primary_color, logo_path))",
    )
    .ilike("full_name", `%${term.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
    .is("team_members.left_at", null);
  if (options?.unclaimedOnly === true) search = search.is("account_id", null);
  if (batch !== null) search = search.eq("batch_year", batch);
  const { data, error } = await search
    .order("full_name")
    .limit(PERSON_SEARCH_LIMIT)
    .returns<SearchRow[]>();
  if (error) throw new Error("Couldn't search people.");

  return data.map((row) => {
    const team = row.team_members.find((m) => m.left_at === null && m.teams)?.teams ?? null;
    return {
      id: row.id,
      fullName: row.full_name,
      batchYear: row.batch_year,
      photoUrl: avatarUrl(row.photo_path),
      claimed: row.account_id !== null,
      hasFootballProfile: row.football_profiles !== null,
      team: team
        ? {
            name: team.name,
            shortName: team.short_name,
            primaryColor: team.primary_color,
            logoUrl: teamImageUrl("team-logos", team.logo_path),
          }
        : null,
    };
  });
}
