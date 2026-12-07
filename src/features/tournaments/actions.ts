"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";
import { tournamentSlug, uniqueSlug } from "@/lib/utilities/slug";
import {
  groupSchema,
  nextGroupName,
  stageSchema,
  tournamentDetailsSchema,
  tournamentSettingsSchema,
  type StageType,
  type TournamentDetailsValues,
  type TournamentImageKind,
  type TournamentSettingsValues,
} from "@/lib/validations/tournament";

import { dbMessage, GENERIC_ERROR } from "./db-errors";
import {
  MAX_TOURNAMENT_IMAGE_BYTES,
  reencodeTournamentImage,
  TOURNAMENT_MEDIA_BUCKET,
  TournamentImageRejectedError,
  tournamentImagePath,
} from "./tournament-media";

// Tournament builder writes (appflow.md 7; schema.md 4.3, 7; step 3.3). Admins write the five
// tournament tables directly (RLS lets only active admins write; schema.md 7), and the database
// triggers hold every rule (publish checks, locks, entries with fixtures). Fixtures go through
// functions: see fixture-actions.ts. Each action re-checks its input; the database has the final
// word, and its messages are shown as they come (db-errors.ts).

export type FieldErrors = Record<string, string>;
export type ActionResult = { ok: true } | { ok: false; error?: string; fieldErrors?: FieldErrors };
export type CreateTournamentResult =
  { ok: true; tournamentId: string } | { ok: false; error?: string; fieldErrors?: FieldErrors };

/** 8-4-4-4-12 hex, as elsewhere (the local seed ids aren't version 4). */
const idSchema = z.guid();
const idList = z.array(z.guid()).max(200);

type ServerClient = Awaited<ReturnType<typeof createClient>>;

function fail(error: { code?: string; message: string }): { ok: false; error: string } {
  return { ok: false, error: dbMessage(error) };
}

function refresh(tournamentId?: string) {
  revalidatePath("/admin/tournaments");
  if (tournamentId) revalidatePath(`/admin/tournaments/${tournamentId}`);
}

function issuesToFields(issues: { path: PropertyKey[]; message: string }[]): FieldErrors {
  const fields: FieldErrors = {};
  for (const issue of issues) fields[String(issue.path[0])] ??= issue.message;
  return fields;
}

function detailsFrom(formData: FormData): TournamentDetailsValues {
  const text = (key: string) => String(formData.get(key) ?? "");
  return {
    name: text("name"),
    seasonYear: text("seasonYear"),
    slug: text("slug"),
    startDate: text("startDate"),
    endDate: text("endDate"),
  };
}

/** Slugs already used that start like `base` (for the -2, -3 suffix). */
async function takenSlugs(supabase: ServerClient, base: string, exceptId?: string) {
  let query = supabase
    .from("tournaments")
    .select("id, slug")
    .like("slug", `${base.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);
  if (exceptId) query = query.neq("id", exceptId);
  const { data } = await query;
  return (data ?? []).map((row) => row.slug);
}

// ---------------------------------------------------------------------------------- create

/** Create sheet (appflow.md 7 step 1): a draft with name, season, dates and a free address. */
export async function createTournament(formData: FormData): Promise<CreateTournamentResult> {
  const parsed = tournamentDetailsSchema.safeParse(detailsFrom(formData));
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };
  const input = parsed.data;

  const supabase = await createClient();
  let slug = input.slug;
  if (slug) {
    if ((await takenSlugs(supabase, slug)).includes(slug)) {
      return { ok: false, fieldErrors: { slug: "That web address is already taken." } };
    }
  } else {
    const base = tournamentSlug(input.name, input.seasonYear);
    slug = uniqueSlug(base, await takenSlugs(supabase, base));
  }

  const { data, error } = await supabase
    .from("tournaments")
    .insert({
      name: input.name,
      slug,
      season_year: input.seasonYear,
      start_date: input.startDate,
      end_date: input.endDate,
    })
    .select("id")
    .single();
  if (error || !data) {
    const message = dbMessage(error ?? { message: "" });
    if (/web address/i.test(message)) return { ok: false, fieldErrors: { slug: message } };
    return { ok: false, error: message };
  }

  refresh();
  return { ok: true, tournamentId: data.id };
}

// --------------------------------------------------------------------------------- details

function fileFrom(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  return value instanceof File && value.size > 0 ? value : null;
}

/**
 * Details step: the create fields plus the logo and banner. A new pick replaces the saved image,
 * `removeLogo` / `removeBanner` clears it, anything else keeps it. An empty address keeps the
 * current one. Replaced or removed files are deleted after the save; new uploads are removed again
 * if the save fails.
 */
export async function updateTournamentDetails(
  tournamentId: string,
  formData: FormData,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const parsed = tournamentDetailsSchema.safeParse(detailsFrom(formData));
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };
  const input = parsed.data;

  const files: [TournamentImageKind, File | null][] = [
    ["logo", fileFrom(formData, "logo")],
    ["banner", fileFrom(formData, "banner")],
  ];
  for (const [kind, file] of files) {
    if (file && file.size > MAX_TOURNAMENT_IMAGE_BYTES) {
      return { ok: false, fieldErrors: { [kind]: "The image is too big." } };
    }
  }

  const supabase = await createClient();
  const { data: current } = await supabase
    .from("tournaments")
    .select("slug, logo_path, banner_path")
    .eq("id", tournamentId)
    .maybeSingle();
  if (!current) return { ok: false, error: "That tournament no longer exists." };

  const storage = supabase.storage.from(TOURNAMENT_MEDIA_BUCKET);
  const uploaded: Partial<Record<TournamentImageKind, string>> = {};
  try {
    for (const [kind, file] of files) {
      if (!file) continue;
      const body = await reencodeTournamentImage(kind, Buffer.from(await file.arrayBuffer()));
      const path = tournamentImagePath(tournamentId);
      const { error } = await storage.upload(path, body, {
        contentType: "image/webp",
        upsert: false,
      });
      if (error) throw new Error(`Upload failed: ${error.message}`);
      uploaded[kind] = path;
    }
  } catch (caught) {
    await storage.remove(Object.values(uploaded));
    if (caught instanceof TournamentImageRejectedError) return { ok: false, error: caught.message };
    return { ok: false, error: "The images couldn't be saved. Please try again." };
  }

  const nextPath = (kind: TournamentImageKind, saved: string | null) =>
    uploaded[kind] ??
    (formData.get(kind === "logo" ? "removeLogo" : "removeBanner") === "1" ? null : saved);
  const logoPath = nextPath("logo", current.logo_path);
  const bannerPath = nextPath("banner", current.banner_path);

  const { error } = await supabase
    .from("tournaments")
    .update({
      name: input.name,
      season_year: input.seasonYear,
      slug: input.slug ?? current.slug,
      start_date: input.startDate,
      end_date: input.endDate,
      logo_path: logoPath,
      banner_path: bannerPath,
    })
    .eq("id", tournamentId);
  if (error) {
    await storage.remove(Object.values(uploaded));
    const message = dbMessage(error);
    if (/web address/i.test(message)) return { ok: false, fieldErrors: { slug: message } };
    return { ok: false, error: message };
  }

  const stale = [
    current.logo_path !== logoPath ? current.logo_path : null,
    current.banner_path !== bannerPath ? current.banner_path : null,
  ].filter((path): path is string => Boolean(path));
  if (stale.length) await storage.remove(stale);

  refresh(tournamentId);
  return { ok: true };
}

// -------------------------------------------------------------------------------- settings

/** Settings step (appflow.md 7 step 2). Locked fields are refused by the database. */
export async function updateTournamentSettings(
  tournamentId: string,
  values: TournamentSettingsValues,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const parsed = tournamentSettingsSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };
  const input = parsed.data;

  const supabase = await createClient();
  const { error } = await supabase
    .from("tournaments")
    .update({
      players_on_field: input.playersOnField,
      squad_size: input.squadSize,
      match_minutes: input.matchMinutes,
      points_win: input.pointsWin,
      points_draw: input.pointsDraw,
      points_loss: input.pointsLoss,
    })
    .eq("id", tournamentId);
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

// ----------------------------------------------------------------------------------- teams

/**
 * Teams step (appflow.md 7 step 3): the entered teams become exactly `teamIds`. Removals go first;
 * a team in a group or with a fixture is refused by the database and the rest stays as it was.
 */
export async function setTournamentTeams(
  tournamentId: string,
  teamIds: string[],
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const parsed = idList.safeParse(teamIds);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };
  const wanted = new Set(parsed.data);

  const supabase = await createClient();
  const { data: entries, error: readError } = await supabase
    .from("tournament_teams")
    .select("team_id")
    .eq("tournament_id", tournamentId);
  if (readError) return fail(readError);

  const current = new Set((entries ?? []).map((entry) => entry.team_id));
  const removed = [...current].filter((id) => !wanted.has(id));
  const added = [...wanted].filter((id) => !current.has(id));

  for (const teamId of removed) {
    const { error } = await supabase
      .from("tournament_teams")
      .delete()
      .eq("tournament_id", tournamentId)
      .eq("team_id", teamId);
    if (error) {
      refresh(tournamentId);
      return fail(error);
    }
  }
  if (added.length) {
    const { error } = await supabase
      .from("tournament_teams")
      .insert(added.map((teamId) => ({ tournament_id: tournamentId, team_id: teamId })));
    if (error) {
      refresh(tournamentId);
      return fail(error);
    }
  }

  refresh(tournamentId);
  return { ok: true };
}

// ---------------------------------------------------------------------------------- stages

/** Stages step (appflow.md 7 step 4): a new stage goes last. */
export async function addStage(
  tournamentId: string,
  values: { name: string; type: StageType },
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const parsed = stageSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };

  const supabase = await createClient();
  const { data: last } = await supabase
    .from("stages")
    .select("order_no")
    .eq("tournament_id", tournamentId)
    .order("order_no", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data: stage, error } = await supabase
    .from("stages")
    .insert({
      tournament_id: tournamentId,
      name: parsed.data.name,
      type: parsed.data.type,
      order_no: (last?.order_no ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error || !stage) return fail(error ?? { message: "" });

  // a plain league starts with its one group, so it's ready for teams (appflow.md 7 "Format")
  if (parsed.data.type === "league") {
    const { error: groupError } = await supabase
      .from("groups")
      .insert({ stage_id: stage.id, name: nextGroupName([]) });
    if (groupError) return fail(groupError);
  }

  refresh(tournamentId);
  return { ok: true };
}

export async function updateStage(
  tournamentId: string,
  stageId: string,
  values: { name: string; type: StageType },
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(stageId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const parsed = stageSchema.safeParse(values);
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("stages")
    .update({ name: parsed.data.name, type: parsed.data.type })
    .eq("id", stageId)
    .eq("tournament_id", tournamentId);
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

/** Swaps the stage with its neighbour (order_no is unique per tournament, so via a spare value). */
export async function moveStage(
  tournamentId: string,
  stageId: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(stageId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { data: stages, error: readError } = await supabase
    .from("stages")
    .select("id, order_no")
    .eq("tournament_id", tournamentId)
    .order("order_no");
  if (readError) return fail(readError);

  const list = stages ?? [];
  const index = list.findIndex((stage) => stage.id === stageId);
  const other = list[direction === "up" ? index - 1 : index + 1];
  if (index < 0 || !other) return { ok: true };
  const stage = list[index];

  const SPARE = 32_000;
  for (const [id, order] of [
    [stage.id, SPARE],
    [other.id, stage.order_no],
    [stage.id, other.order_no],
  ] as const) {
    const { error } = await supabase.from("stages").update({ order_no: order }).eq("id", id);
    if (error) {
      refresh(tournamentId);
      return fail(error);
    }
  }

  refresh(tournamentId);
  return { ok: true };
}

/** Deletes a stage with its groups; refused while it has fixtures. */
export async function deleteStage(tournamentId: string, stageId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(stageId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { count } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("stage_id", stageId);
  if (count) return { ok: false, error: "This stage has fixtures. Delete them first." };

  const { error } = await supabase
    .from("stages")
    .delete()
    .eq("id", stageId)
    .eq("tournament_id", tournamentId);
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

// ---------------------------------------------------------------------------------- groups

/** Adds the next lettered group ("Group B") to a league stage. */
export async function addGroup(tournamentId: string, stageId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(stageId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { data: groups } = await supabase.from("groups").select("name").eq("stage_id", stageId);
  const { error } = await supabase
    .from("groups")
    .insert({ stage_id: stageId, name: nextGroupName((groups ?? []).map((group) => group.name)) });
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

export async function renameGroup(
  tournamentId: string,
  groupId: string,
  name: string,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(groupId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const parsed = groupSchema.safeParse({ name });
  if (!parsed.success) return { ok: false, fieldErrors: issuesToFields(parsed.error.issues) };

  const supabase = await createClient();
  const { error } = await supabase
    .from("groups")
    .update({ name: parsed.data.name })
    .eq("id", groupId);
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

/** Deletes a group with its team list; refused while it has fixtures. */
export async function deleteGroup(tournamentId: string, groupId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(groupId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const supabase = await createClient();
  const { count } = await supabase
    .from("matches")
    .select("id", { count: "exact", head: true })
    .eq("group_id", groupId);
  if (count) return { ok: false, error: "This group has fixtures. Delete them first." };

  const { error } = await supabase.from("groups").delete().eq("id", groupId);
  if (error) return fail(error);

  refresh(tournamentId);
  return { ok: true };
}

/** The group's teams become exactly `teamIds` (each must be entered in the tournament). */
export async function setGroupTeams(
  tournamentId: string,
  groupId: string,
  teamIds: string[],
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success || !idSchema.safeParse(groupId).success) {
    return { ok: false, error: GENERIC_ERROR };
  }
  const parsed = idList.safeParse(teamIds);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };
  const wanted = new Set(parsed.data);

  const supabase = await createClient();
  const { data: entries, error: readError } = await supabase
    .from("group_teams")
    .select("team_id")
    .eq("group_id", groupId);
  if (readError) return fail(readError);

  const current = new Set((entries ?? []).map((entry) => entry.team_id));
  for (const teamId of [...current].filter((id) => !wanted.has(id))) {
    const { error } = await supabase
      .from("group_teams")
      .delete()
      .eq("group_id", groupId)
      .eq("team_id", teamId);
    if (error) {
      refresh(tournamentId);
      return fail(error);
    }
  }
  const added = [...wanted].filter((id) => !current.has(id));
  if (added.length) {
    const { error } = await supabase
      .from("group_teams")
      .insert(added.map((teamId) => ({ group_id: groupId, team_id: teamId })));
    if (error) {
      refresh(tournamentId);
      return fail(error);
    }
  }

  refresh(tournamentId);
  return { ok: true };
}

// ------------------------------------------------------------------------ publish, delete

/** Publish (draft → upcoming) or unpublish (upcoming → draft); the database checks both. */
export async function setTournamentPublished(
  tournamentId: string,
  publish: boolean,
): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tournaments")
    .update({ status: publish ? "upcoming" : "draft" })
    .eq("id", tournamentId)
    .eq("status", publish ? "draft" : "upcoming")
    .select("id");
  if (error) return fail(error);
  if (!data?.length) {
    return {
      ok: false,
      error: publish
        ? "This tournament isn't a draft any more."
        : "This tournament can't go back to draft.",
    };
  }

  refresh(tournamentId);
  return { ok: true };
}

/** Deletes a draft with everything in it (the database refuses anything else) and its images. */
export async function deleteTournament(tournamentId: string): Promise<ActionResult> {
  if (!idSchema.safeParse(tournamentId).success) return { ok: false, error: GENERIC_ERROR };
  const supabase = await createClient();
  const storage = supabase.storage.from(TOURNAMENT_MEDIA_BUCKET);
  const { data: files } = await storage.list(tournamentId);

  const { data, error } = await supabase
    .from("tournaments")
    .delete()
    .eq("id", tournamentId)
    .select("id");
  if (error) return fail(error);
  if (!data?.length) return { ok: false, error: "That tournament no longer exists." };

  if (files?.length) await storage.remove(files.map((file) => `${tournamentId}/${file.name}`));
  refresh();
  return { ok: true };
}
