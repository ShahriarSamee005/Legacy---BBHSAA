"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { dbMessage, GENERIC_ERROR } from "@/features/tournaments/db-errors";
import { createClient } from "@/lib/supabase/server";
import { EVENT_TYPES, finishPayloadSchema, type FinishPayload } from "@/lib/validations/match";
import { reasonSchema } from "@/lib/validations/moderation";
import { POSITIONS } from "@/lib/validations/profile";

import {
  MAX_SHEET_PHOTO_BYTES,
  reencodeSheetPhoto,
  SHEET_PHOTO_BUCKET,
  SheetPhotoRejectedError,
  sheetPhotoPath,
} from "./sheet-photo";

// Match console writes (appflow.md 8; schema.md 6; step 3.4). Each goes through the 3.2
// function of the same name, admins only. Every call carries an operation key made on the device
// for that tap, so a double tap or a retry replays the first result instead of writing twice
// (schema.md 4.6 operation_keys). Event writes are queued on the device first (step 3.5,
// offline/console-sync.ts); a failure says the database error code so the queue can tell a
// refusal from a race with its own earlier try.

export type ConsoleResult = { ok: true } | { ok: false; error: string; code?: string };

const id = z.guid();
const key = z.guid();
const minute = z.number().int().min(0).max(200).nullable();

function done(matchId: string): ConsoleResult {
  revalidatePath(`/admin/matches/${matchId}`);
  return { ok: true };
}

function failed(error: { code?: string; message: string }): ConsoleResult & { ok: false } {
  return { ok: false, error: dbMessage(error), code: error.code };
}

const bad: ConsoleResult = { ok: false, error: GENERIC_ERROR };

// ------------------------------------------------------------------------------- team sheets

/**
 * Saves a team's sheet (appflow.md 8b): jersey numbers in sheet order, optional per-match
 * positions, an optional photo of the paper sheet. Sent as form data so the photo can travel with
 * it: `matchId`, `teamId`, `numbers` and `positions` (JSON), `operationKey`, `photo` (file).
 */
export async function saveTeamSheet(formData: FormData): Promise<ConsoleResult> {
  const matchId = id.safeParse(formData.get("matchId"));
  const teamId = id.safeParse(formData.get("teamId"));
  const operationKey = key.safeParse(formData.get("operationKey"));
  let numbers: unknown;
  let positions: unknown;
  try {
    numbers = JSON.parse(String(formData.get("numbers") ?? "[]"));
    positions = JSON.parse(String(formData.get("positions") ?? "null"));
  } catch {
    return bad;
  }
  const parsedNumbers = z.array(z.number().int().min(0).max(99)).min(1).max(30).safeParse(numbers);
  const parsedPositions = z
    .array(z.enum(POSITIONS).nullable())
    .max(30)
    .nullable()
    .safeParse(positions);
  if (
    !matchId.success ||
    !teamId.success ||
    !operationKey.success ||
    !parsedNumbers.success ||
    !parsedPositions.success
  ) {
    return bad;
  }

  const supabase = await createClient();
  let photoPath: string | null = null;
  const photo = formData.get("photo");
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > MAX_SHEET_PHOTO_BYTES) return { ok: false, error: "The photo is too big." };
    try {
      const body = await reencodeSheetPhoto(Buffer.from(await photo.arrayBuffer()));
      photoPath = sheetPhotoPath(matchId.data, teamId.data);
      const { error } = await supabase.storage
        .from(SHEET_PHOTO_BUCKET)
        .upload(photoPath, body, { contentType: "image/jpeg", upsert: true });
      if (error) throw new Error(error.message);
    } catch (caught) {
      if (caught instanceof SheetPhotoRejectedError) return { ok: false, error: caught.message };
      return { ok: false, error: "The sheet photo couldn't be saved. Please try again." };
    }
  }

  const { error } = await supabase.rpc("save_team_sheet", {
    p_match_id: matchId.data,
    p_team_id: teamId.data,
    p_jersey_numbers: parsedNumbers.data,
    // the generated types can't express nullable arguments; null keeps the profile positions
    p_positions: parsedPositions.data as ("GK" | "DEF" | "MID" | "FWD")[],
    p_photo_path: photoPath as string,
    p_operation_key: operationKey.data,
  });
  if (error) return failed(error);
  return done(matchId.data);
}

/** "Same as last match" (prd.md M3). */
export async function copyLastLineup(
  matchId: string,
  teamId: string,
  operationKey: string,
): Promise<ConsoleResult & { skipped?: string[] }> {
  if (![matchId, teamId].every((value) => id.safeParse(value).success)) return bad;
  if (!key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("copy_last_lineup", {
    p_match_id: matchId,
    p_team_id: teamId,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  const skipped = (data as { skipped?: { full_name: string }[] } | null)?.skipped ?? [];
  revalidatePath(`/admin/matches/${matchId}`);
  return { ok: true, skipped: skipped.map((entry) => entry.full_name) };
}

// --------------------------------------------------------------------------------------- live

export async function startMatch(matchId: string, operationKey: string): Promise<ConsoleResult> {
  if (!id.safeParse(matchId).success || !key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { error } = await supabase.rpc("start_match", {
    p_match_id: matchId,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  return done(matchId);
}

const eventSchema = z.object({
  type: z.enum(EVENT_TYPES),
  personId: id,
  assistPersonId: id.nullable(),
  minute,
});
export type EventInput = z.input<typeof eventSchema>;

export async function recordEvent(
  matchId: string,
  teamId: string,
  event: EventInput,
  operationKey: string,
): Promise<ConsoleResult & { eventId?: string }> {
  const parsed = eventSchema.safeParse(event);
  if (![matchId, teamId].every((value) => id.safeParse(value).success)) return bad;
  if (!parsed.success || !key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("record_event", {
    p_match_id: matchId,
    p_team_id: teamId,
    p_type: parsed.data.type,
    p_person_id: parsed.data.personId,
    p_assist_person_id: parsed.data.assistPersonId as string,
    p_minute: parsed.data.minute as number,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  const eventId = (data as { event_id?: string } | null)?.event_id;
  return { ...done(matchId), eventId };
}

export async function updateEvent(
  matchId: string,
  eventId: string,
  event: EventInput,
  operationKey: string,
): Promise<ConsoleResult> {
  const parsed = eventSchema.safeParse(event);
  if (![matchId, eventId].every((value) => id.safeParse(value).success)) return bad;
  if (!parsed.success || !key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_event", {
    p_event_id: eventId,
    p_type: parsed.data.type,
    p_person_id: parsed.data.personId,
    p_assist_person_id: parsed.data.assistPersonId as string,
    p_minute: parsed.data.minute as number,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  return done(matchId);
}

export async function deleteEvent(
  matchId: string,
  eventId: string,
  operationKey: string,
): Promise<ConsoleResult> {
  if (![matchId, eventId].every((value) => id.safeParse(value).success)) return bad;
  if (!key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_event", {
    p_event_id: eventId,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  return done(matchId);
}

// ------------------------------------------------------------------------ full time, reopen

export async function finishMatch(
  matchId: string,
  payload: FinishPayload,
  operationKey: string,
): Promise<ConsoleResult> {
  const parsed = finishPayloadSchema.safeParse(payload);
  if (!id.safeParse(matchId).success || !parsed.success || !key.safeParse(operationKey).success) {
    return bad;
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("finish_match", {
    p_match_id: matchId,
    p_payload: parsed.data,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  return done(matchId);
}

export async function reopenMatch(
  matchId: string,
  reason: string,
  operationKey: string,
): Promise<ConsoleResult> {
  const parsed = reasonSchema.safeParse(reason ?? "");
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!id.safeParse(matchId).success || !key.safeParse(operationKey).success) return bad;
  const supabase = await createClient();
  const { error } = await supabase.rpc("reopen_match", {
    p_match_id: matchId,
    p_reason: parsed.data,
    p_operation_key: operationKey,
  });
  if (error) return failed(error);
  return done(matchId);
}
