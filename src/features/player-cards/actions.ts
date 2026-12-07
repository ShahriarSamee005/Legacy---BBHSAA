"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getMyProfile } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";

import { isCardCrop } from "./card-crop";
import {
  MAX_UPLOAD_BYTES,
  PhotoRejectedError,
  reencodeCutout,
  reencodeOriginal,
} from "./photo-processing";

// Save a card photo (appflow.md 2a, teckstack.md 7 step 5, schema.md 6 + 8).
// The browser has already uploaded both files straight to Storage, in the player's folder: his
// own, or (step 2.5) an unclaimed team-mate's when a captain / owner / admin adds the photo
// (`personId`). set_card_photo and the avatars storage rules check that right again.
// Here: check they're the caller's, re-encode them with Sharp (same paths), save with
// set_card_photo, then delete the previous photo pair. On failure the new files are removed.

const BUCKET = "avatars";

const inputSchema = z.object({
  /** Whose photo: leave out for the caller's own. Any 8-4-4-4-12 id (seed ids aren't v4). */
  personId: z.guid().optional(),
  photoPath: z.string().min(1).max(200),
  cutoutPath: z.string().min(1).max(200).nullable(),
  mode: z.enum(["cutout", "original"]),
  crop: z.unknown().refine((value) => value === null || isCardCrop(value)),
});

export type SaveCardPhotoInput = z.infer<typeof inputSchema>;
export type SaveCardPhotoResult = { ok: true } | { ok: false; error: string };

const GENERIC_ERROR = "Couldn't save your photo. Please try again.";

/**
 * A Storage upload refused by the insert policy: in your own folder that's the step 5.6 limit
 * (10 files an hour per folder), so it gets a sentence of its own.
 */
class UploadLimitError extends Error {}
function uploadError(message: string) {
  return /row-level security/i.test(message)
    ? new UploadLimitError(
        "You've added a lot of images in the last hour. Try again in a little while.",
      )
    : new Error(`Upload failed: ${message}`);
}

export async function saveCardPhoto(input: SaveCardPhotoInput): Promise<SaveCardPhotoResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: GENERIC_ERROR };
  const { photoPath, cutoutPath, mode, crop } = parsed.data;

  const profile = await getMyProfile();
  const personId = parsed.data.personId ?? profile?.personId;
  if (!personId) return { ok: false, error: "Create your football ID first." };

  const supabase = await createClient();
  // The photo pair to delete once the new one is saved (schema.md 8).
  let previous: (string | null)[];
  if (profile && personId === profile.personId) {
    previous = [profile.photoPath, profile.cardCutoutPath];
  } else {
    const { data: person } = await supabase
      .from("people")
      .select("photo_path, football_profiles(card_cutout_path)")
      .eq("id", personId)
      .maybeSingle();
    if (!person) return { ok: false, error: GENERIC_ERROR };
    const football = person.football_profiles as { card_cutout_path: string | null } | null;
    previous = [person.photo_path, football?.card_cutout_path ?? null];
  }

  const folder = `${personId}/`;
  const newPaths = [photoPath, ...(cutoutPath ? [cutoutPath] : [])];
  if (!newPaths.every((path) => path.startsWith(folder) && !path.includes(".."))) {
    return { ok: false, error: GENERIC_ERROR };
  }

  const storage = supabase.storage.from(BUCKET);
  const removeNew = () => storage.remove(newPaths);

  try {
    const download = async (path: string) => {
      const { data, error } = await storage.download(path);
      if (error || !data) throw new Error(`Download failed: ${error?.message}`);
      if (data.size > MAX_UPLOAD_BYTES) throw new PhotoRejectedError("The photo is too big.");
      return Buffer.from(await data.arrayBuffer());
    };
    const upload = async (path: string, body: Buffer, contentType: string) => {
      const { error } = await storage.upload(path, body, { contentType, upsert: true });
      if (error) throw uploadError(error.message);
    };

    await upload(photoPath, await reencodeOriginal(await download(photoPath)), "image/webp");
    if (cutoutPath) {
      await upload(cutoutPath, await reencodeCutout(await download(cutoutPath)), "image/png");
    }

    const { error } = await supabase.rpc("set_card_photo", {
      p_person_id: personId,
      p_photo_path: photoPath,
      // the generated types can't express a nullable argument; null means "no cut-out"
      p_cutout_path: cutoutPath as string,
      p_mode: mode,
      p_crop: crop as never,
    });
    if (error) {
      await removeNew();
      return {
        ok: false,
        error: error.code === "42501" ? "Your account can't make changes." : GENERIC_ERROR,
      };
    }
  } catch (error) {
    await removeNew();
    return {
      ok: false,
      error:
        error instanceof PhotoRejectedError || error instanceof UploadLimitError
          ? error.message
          : GENERIC_ERROR,
    };
  }

  // The new photo is saved: delete the previous pair (schema.md 8), best effort.
  const oldPaths = previous.filter(
    (path): path is string => Boolean(path) && !newPaths.includes(path as string),
  );
  if (oldPaths.length > 0) await storage.remove(oldPaths);

  revalidatePath("/me");
  revalidatePath("/players");
  revalidatePath(`/players/${personId}`);
  if (personId !== profile?.personId) revalidatePath("/teams", "layout");
  return { ok: true };
}
