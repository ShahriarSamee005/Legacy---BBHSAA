"use server";

import { revalidatePath } from "next/cache";

import { getMyProfile } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";
import { teamDetailsSchema, type TeamFormValues } from "@/lib/validations/team";

import {
  MAX_TEAM_IMAGE_BYTES,
  reencodeTeamImage,
  TEAM_IMAGE_BUCKETS,
  TeamImageRejectedError,
  teamImagePath,
} from "./team-images";

// Register a team (appflow.md 4a, schema.md 6, 8). One submit: the browser sends the fields and
// the square-cropped logo / jersey (small WebP blobs) as form data. Here: register_team (pending,
// no images yet: an owner may only upload inside an existing team's folder), upload the images
// through the caller's own client so the storage rules apply, re-encode them with Sharp (same
// paths), then update_team with the paths. If anything fails after the team exists, the uploaded
// files are removed and the team is left without images (the owner can add them on the Team tab).

export type TeamFieldErrors = Partial<Record<keyof TeamFormValues | "logo" | "jersey", string>>;
export type RegisterTeamResult =
  { ok: true; teamId: string } | { ok: false; fieldErrors?: TeamFieldErrors; formError?: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

type DbError = { code?: string; message: string };

function fromDbError(error: DbError): RegisterTeamResult {
  const text = error.message;
  if (error.code === "42501") return { ok: false, formError: "Your account can't make changes." };
  if (error.code === "P0002") {
    return { ok: false, formError: "You need a football ID before registering a team." };
  }
  if (error.code === "23505") {
    return { ok: false, fieldErrors: { name: "A team with this name already exists." } };
  }
  if (error.code === "22023" || error.code === "23514") {
    if (/short name/i.test(text)) return { ok: false, fieldErrors: { shortName: text } };
    if (/team name/i.test(text)) return { ok: false, fieldErrors: { name: text } };
    if (/colou?r/i.test(text)) return { ok: false, fieldErrors: { primaryColor: text } };
  }
  return { ok: false, formError: GENERIC_ERROR };
}

function fileFrom(formData: FormData, key: string): File | null {
  const value = formData.get(key);
  return value instanceof File && value.size > 0 ? value : null;
}

export async function registerTeam(formData: FormData): Promise<RegisterTeamResult> {
  const parsed = teamDetailsSchema.safeParse({
    name: formData.get("name") ?? "",
    shortName: formData.get("shortName") ?? "",
    primaryColor: formData.get("primaryColor") ?? "",
  });
  if (!parsed.success) {
    const fieldErrors: TeamFieldErrors = {};
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof TeamFormValues;
      fieldErrors[field] ??= issue.message;
    }
    return { ok: false, fieldErrors };
  }
  const input = parsed.data;
  const logo = fileFrom(formData, "logo");
  const jersey = fileFrom(formData, "jersey");
  for (const [key, file] of [
    ["logo", logo],
    ["jersey", jersey],
  ] as const) {
    if (file && file.size > MAX_TEAM_IMAGE_BYTES) {
      return { ok: false, fieldErrors: { [key]: "The image is too big." } };
    }
  }

  const profile = await getMyProfile();
  if (!profile) {
    return { ok: false, formError: "You need a football ID before registering a team." };
  }

  const supabase = await createClient();
  const { data: teamId, error } = await supabase.rpc("register_team", {
    p_name: input.name,
    p_short_name: input.shortName,
    // the generated types can't express nullable arguments; null means "no image yet"
    p_logo_path: null as unknown as string,
    p_jersey_path: null as unknown as string,
    p_primary_color: input.primaryColor,
  });
  if (error || !teamId) return fromDbError(error ?? { message: "no team id" });

  revalidatePath("/teams/register");
  revalidatePath("/admin");

  if (!logo && !jersey) return { ok: true, teamId };

  // Images: upload, re-encode, then attach with update_team. Best effort: a failure here leaves
  // the pending team without images rather than failing the registration.
  const uploaded: { kind: "logo" | "jersey"; path: string }[] = [];
  const removeUploaded = async () => {
    await Promise.all(
      uploaded.map(({ kind, path }) =>
        supabase.storage.from(TEAM_IMAGE_BUCKETS[kind]).remove([path]),
      ),
    );
  };
  try {
    for (const [kind, file] of [
      ["logo", logo],
      ["jersey", jersey],
    ] as const) {
      if (!file) continue;
      const body = await reencodeTeamImage(kind, Buffer.from(await file.arrayBuffer()));
      const path = teamImagePath(teamId);
      const { error: uploadError } = await supabase.storage
        .from(TEAM_IMAGE_BUCKETS[kind])
        .upload(path, body, { contentType: "image/webp", upsert: false });
      if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);
      uploaded.push({ kind, path });
    }

    const { error: updateError } = await supabase.rpc("update_team", {
      p_team_id: teamId,
      p_name: input.name,
      p_short_name: input.shortName,
      p_logo_path: (uploaded.find((u) => u.kind === "logo")?.path ?? null) as unknown as string,
      p_jersey_path: (uploaded.find((u) => u.kind === "jersey")?.path ?? null) as unknown as string,
      p_primary_color: input.primaryColor,
    });
    if (updateError) throw new Error(`update_team failed: ${updateError.message}`);
  } catch (caught) {
    await removeUploaded();
    const message =
      caught instanceof TeamImageRejectedError
        ? caught.message
        : "The team was registered, but its images couldn't be saved. You can add them later.";
    return { ok: false, formError: message };
  }

  revalidatePath("/teams/register");
  return { ok: true, teamId };
}
