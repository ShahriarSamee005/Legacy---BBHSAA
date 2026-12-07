"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getMyProfile } from "@/features/people/queries";
import { createClient } from "@/lib/supabase/server";
import { reasonSchema } from "@/lib/validations/moderation";
import {
  newOwnerSchema,
  teamDetailsSchema,
  type NewOwnerFormValues,
  type NewOwnerInput,
  type TeamDetailsInput,
  type TeamFormValues,
} from "@/lib/validations/team";

import {
  MAX_TEAM_IMAGE_BYTES,
  reencodeTeamImage,
  TEAM_IMAGE_BUCKETS,
  TeamImageRejectedError,
  teamImagePath,
} from "./team-images";

// Team writes (schema.md 6, 8): register (appflow.md 4a), admin review (12), admin create (4b).
// Register a team: one submit: the browser sends the fields and
// the square-cropped logo / jersey (small WebP blobs) as form data. Here: register_team (pending,
// no images yet: an owner may only upload inside an existing team's folder), upload the images
// through the caller's own client so the storage rules apply, re-encode them with Sharp (same
// paths), then update_team with the paths. If anything fails after the team exists, the uploaded
// files are removed and the team is left without images (the owner can add them on the Team tab).

export type TeamFieldErrors = Partial<Record<keyof TeamFormValues | "logo" | "jersey", string>>;
export type RegisterTeamResult =
  { ok: true; teamId: string } | { ok: false; fieldErrors?: TeamFieldErrors; formError?: string };

const GENERIC_ERROR = "Something went wrong. Please try again.";

/**
 * Any 8-4-4-4-12 hex id. Not z.uuid(): that also checks the RFC version bits, and the local seed
 * people (5eed0000-…, supabase/seed.sql) aren't version 4. The database checks the id anyway.
 */
const idSchema = z.guid();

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

export async function registerTeam(formData: FormData): Promise<RegisterTeamResult> {
  const parsed = parseTeamFields(formData);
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
  const sizeErrors = imageSizeErrors(logo, jersey);
  if (sizeErrors) return { ok: false, fieldErrors: sizeErrors };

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

  const attached = await attachTeamImages(supabase, teamId, input, logo, jersey);
  if (!attached.ok) {
    return {
      ok: false,
      formError:
        attached.rejected ??
        "The team was registered, but its images couldn't be saved. You can add them later.",
    };
  }
  return { ok: true, teamId };
}

type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Uploads the logo / jersey into the new team's folder, re-encodes them, and attaches them with
 * update_team (schema.md 6: images are uploaded after the team exists). Best effort: on failure
 * the uploaded files are removed and the team is left without images.
 */
async function attachTeamImages(
  supabase: ServerClient,
  teamId: string,
  input: TeamDetailsInput,
  logo: File | null,
  jersey: File | null,
): Promise<{ ok: true } | { ok: false; rejected?: string }> {
  if (!logo && !jersey) return { ok: true };

  const uploaded: { kind: "logo" | "jersey"; path: string }[] = [];
  try {
    for (const [kind, file] of [
      ["logo", logo],
      ["jersey", jersey],
    ] as const) {
      if (!file) continue;
      const body = await reencodeTeamImage(kind, Buffer.from(await file.arrayBuffer()));
      const path = teamImagePath(teamId);
      const { error: storageError } = await supabase.storage
        .from(TEAM_IMAGE_BUCKETS[kind])
        .upload(path, body, { contentType: "image/webp", upsert: false });
      if (storageError) throw uploadError(storageError.message);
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
    return { ok: true };
  } catch (caught) {
    await Promise.all(
      uploaded.map(({ kind, path }) =>
        supabase.storage.from(TEAM_IMAGE_BUCKETS[kind]).remove([path]),
      ),
    );
    return {
      ok: false,
      rejected:
        caught instanceof TeamImageRejectedError || caught instanceof UploadLimitError
          ? caught.message
          : undefined,
    };
  }
}

function parseTeamFields(formData: FormData) {
  return teamDetailsSchema.safeParse({
    name: formData.get("name") ?? "",
    shortName: formData.get("shortName") ?? "",
    primaryColor: formData.get("primaryColor") ?? "",
  });
}

function imageSizeErrors(logo: File | null, jersey: File | null): TeamFieldErrors | null {
  const errors: TeamFieldErrors = {};
  if (logo && logo.size > MAX_TEAM_IMAGE_BYTES) errors.logo = "The image is too big.";
  if (jersey && jersey.size > MAX_TEAM_IMAGE_BYTES) errors.jersey = "The image is too big.";
  return Object.keys(errors).length ? errors : null;
}

/** Escapes LIKE wildcards so an ilike() matches the text exactly (case-insensitive). */
function exactLike(text: string) {
  return text.replace(/[\\%_]/g, (c) => `\\${c}`);
}

// ---------------------------------------------------------------------------------------------
// Admin: approve / reject a pending team (appflow.md 12, schema.md 6 review_team).

export type ReviewTeamResult = { ok: true } | { ok: false; error: string };

export async function reviewTeam(
  teamId: string,
  approve: boolean,
  reason: string,
): Promise<ReviewTeamResult> {
  if (!idSchema.safeParse(teamId).success) return { ok: false, error: GENERIC_ERROR };
  let checkedReason: string | null = null;
  if (!approve) {
    const parsed = reasonSchema.safeParse(reason ?? "");
    if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
    checkedReason = parsed.data;
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("review_team", {
    p_team_id: teamId,
    p_approve: approve === true,
    p_reason: checkedReason as unknown as string,
  });
  if (error) {
    if (error.code === "42501") return { ok: false, error: "Only admins can review teams." };
    if (error.code === "P0002") return { ok: false, error: "That team no longer exists." };
    if (error.code === "22023") return { ok: false, error: error.message };
    return { ok: false, error: GENERIC_ERROR };
  }

  revalidatePath("/admin");
  revalidatePath("/admin/teams");
  return { ok: true };
}

// ---------------------------------------------------------------------------------------------
// Admin: create a team for an owner (appflow.md 4b, schema.md 6 admin_create_team). The owner is
// an existing person, or a new unclaimed person made with admin_create_person. The team is active
// at once. Images travel the same way as in registerTeam.

type NewOwnerField = `owner.${keyof NewOwnerFormValues}`;
export type AdminCreateTeamFieldErrors = TeamFieldErrors &
  Partial<Record<"owner" | NewOwnerField, string>>;
export type AdminCreateTeamResult =
  | { ok: true; teamId: string; imagesFailed?: string }
  | { ok: false; fieldErrors?: AdminCreateTeamFieldErrors; formError?: string };

export async function adminCreateTeam(formData: FormData): Promise<AdminCreateTeamResult> {
  const fieldErrors: AdminCreateTeamFieldErrors = {};
  const parsed = parseTeamFields(formData);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = issue.path[0] as keyof TeamFormValues;
      fieldErrors[field] ??= issue.message;
    }
  }

  const ownerMode = formData.get("ownerMode");
  let ownerPersonId: string | null = null;
  let newOwner: NewOwnerInput | null = null;
  if (ownerMode === "existing") {
    const id = idSchema.safeParse(formData.get("ownerPersonId"));
    if (id.success) ownerPersonId = id.data;
    else fieldErrors.owner = "Pick the owner.";
  } else if (ownerMode === "new") {
    const owner = newOwnerSchema.safeParse({
      fullName: formData.get("ownerFullName") ?? "",
      batchYear: formData.get("ownerBatchYear") ?? "",
      phone: formData.get("ownerPhone") ?? "",
    });
    if (owner.success) newOwner = owner.data;
    else {
      for (const issue of owner.error.issues) {
        fieldErrors[`owner.${String(issue.path[0])}` as NewOwnerField] ??= issue.message;
      }
    }
  } else {
    fieldErrors.owner = "Pick the owner.";
  }

  const logo = fileFrom(formData, "logo");
  const jersey = fileFrom(formData, "jersey");
  Object.assign(fieldErrors, imageSizeErrors(logo, jersey));
  if (!parsed.success || Object.keys(fieldErrors).length) return { ok: false, fieldErrors };
  const input = parsed.data;

  const supabase = await createClient();

  // Check the name before creating a new owner, so a duplicate name doesn't leave an orphan
  // person behind. admin_create_team checks again (the unique index has the final word).
  const { data: clash, error: clashError } = await supabase
    .from("teams")
    .select("id")
    .ilike("name", exactLike(input.name))
    .in("status", ["pending", "active"])
    .limit(1);
  if (clashError) return { ok: false, formError: GENERIC_ERROR };
  if (clash.length) {
    return { ok: false, fieldErrors: { name: "A team with this name already exists." } };
  }

  if (newOwner) {
    const { data: personId, error } = await supabase.rpc("admin_create_person", {
      p_full_name: newOwner.fullName,
      p_batch_year: newOwner.batchYear as unknown as number,
      p_phone: newOwner.phone as unknown as string,
    });
    if (error || !personId) {
      if (error?.code === "42501") return { ok: false, formError: "Only admins can do this." };
      if (error?.code === "22023" && /batch/i.test(error.message)) {
        return { ok: false, fieldErrors: { "owner.batchYear": error.message } };
      }
      if (error?.code === "22023" && /name/i.test(error.message)) {
        return { ok: false, fieldErrors: { "owner.fullName": error.message } };
      }
      return { ok: false, formError: GENERIC_ERROR };
    }
    ownerPersonId = personId;
  }

  const { data: teamId, error } = await supabase.rpc("admin_create_team", {
    p_name: input.name,
    p_short_name: input.shortName,
    p_logo_path: null as unknown as string,
    p_jersey_path: null as unknown as string,
    p_primary_color: input.primaryColor,
    p_owner_person_id: ownerPersonId as string,
  });
  if (error || !teamId) {
    if (error?.code === "42501") return { ok: false, formError: "Only admins can do this." };
    if (error?.code === "P0002") return { ok: false, fieldErrors: { owner: error.message } };
    const result = fromDbError(error ?? { message: "no team id" });
    return result.ok ? { ok: false, formError: GENERIC_ERROR } : result;
  }

  revalidatePath("/admin");
  revalidatePath("/admin/teams");

  const attached = await attachTeamImages(supabase, teamId, input, logo, jersey);
  if (!attached.ok) {
    return {
      ok: true,
      teamId,
      imagesFailed:
        attached.rejected ??
        "The team was created, but its images couldn't be saved. Add them later on the Team tab.",
    };
  }
  return { ok: true, teamId };
}

// ---------------------------------------------------------------------------------------------
// Owner / admin edits the team (manage page, Team tab; appflow.md 4a, schema.md 6 update_team).
// The same fields as register. Images: a new pick replaces the saved one, `removeLogo` /
// `removeJersey` clears it, anything else keeps it. The replaced or removed files are deleted
// after the save (1 GB Free-plan storage); new uploads are removed again if the save fails.

export async function updateTeamDetails(
  teamId: string,
  formData: FormData,
): Promise<RegisterTeamResult> {
  if (!idSchema.safeParse(teamId).success) return { ok: false, formError: GENERIC_ERROR };
  const parsed = parseTeamFields(formData);
  if (!parsed.success) {
    const fieldErrors: TeamFieldErrors = {};
    for (const issue of parsed.error.issues) {
      fieldErrors[issue.path[0] as keyof TeamFormValues] ??= issue.message;
    }
    return { ok: false, fieldErrors };
  }
  const input = parsed.data;
  const logo = fileFrom(formData, "logo");
  const jersey = fileFrom(formData, "jersey");
  const sizeErrors = imageSizeErrors(logo, jersey);
  if (sizeErrors) return { ok: false, fieldErrors: sizeErrors };

  const supabase = await createClient();
  const { data: team } = await supabase
    .from("teams")
    .select("logo_path, jersey_path")
    .eq("id", teamId)
    .maybeSingle();
  if (!team) return { ok: false, formError: "That team no longer exists." };

  const uploaded: { kind: "logo" | "jersey"; path: string }[] = [];
  const removeUploaded = () =>
    Promise.all(
      uploaded.map(({ kind, path }) =>
        supabase.storage.from(TEAM_IMAGE_BUCKETS[kind]).remove([path]),
      ),
    );
  try {
    for (const [kind, file] of [
      ["logo", logo],
      ["jersey", jersey],
    ] as const) {
      if (!file) continue;
      const body = await reencodeTeamImage(kind, Buffer.from(await file.arrayBuffer()));
      const path = teamImagePath(teamId);
      const { error } = await supabase.storage
        .from(TEAM_IMAGE_BUCKETS[kind])
        .upload(path, body, { contentType: "image/webp", upsert: false });
      if (error) throw uploadError(error.message);
      uploaded.push({ kind, path });
    }
  } catch (caught) {
    await removeUploaded();
    if (caught instanceof TeamImageRejectedError || caught instanceof UploadLimitError) {
      return { ok: false, formError: caught.message };
    }
    return { ok: false, formError: "The images couldn't be saved. Please try again." };
  }

  const nextPath = (kind: "logo" | "jersey", current: string | null) => {
    const fresh = uploaded.find((u) => u.kind === kind)?.path;
    if (fresh) return fresh;
    const removeKey = kind === "logo" ? "removeLogo" : "removeJersey";
    return formData.get(removeKey) === "1" ? null : current;
  };
  const logoPath = nextPath("logo", team.logo_path);
  const jerseyPath = nextPath("jersey", team.jersey_path);

  const { error } = await supabase.rpc("update_team", {
    p_team_id: teamId,
    p_name: input.name,
    p_short_name: input.shortName,
    // the generated types can't express nullable arguments; null means "no image"
    p_logo_path: logoPath as string,
    p_jersey_path: jerseyPath as string,
    p_primary_color: input.primaryColor,
  });
  if (error) {
    await removeUploaded();
    if (error.code === "42501" && !/not active/i.test(error.message)) {
      return { ok: false, formError: "Only the owner or an admin can edit this team." };
    }
    if (error.code === "22023" && /can't be edited/i.test(error.message)) {
      return { ok: false, formError: error.message };
    }
    return fromDbError(error);
  }

  // Saved: delete the files that were replaced or removed (best effort).
  const stale: { kind: "logo" | "jersey"; path: string }[] = [];
  if (team.logo_path && team.logo_path !== logoPath)
    stale.push({ kind: "logo", path: team.logo_path });
  if (team.jersey_path && team.jersey_path !== jerseyPath) {
    stale.push({ kind: "jersey", path: team.jersey_path });
  }
  await Promise.all(
    stale.map(({ kind, path }) => supabase.storage.from(TEAM_IMAGE_BUCKETS[kind]).remove([path])),
  );

  revalidatePath(`/teams/${teamId}/manage`);
  revalidatePath(`/teams/${teamId}`);
  revalidatePath("/teams");
  revalidatePath("/teams/register");
  revalidatePath("/me/teams");
  revalidatePath("/admin/teams");
  return { ok: true, teamId };
}
