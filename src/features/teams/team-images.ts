import "server-only";

import sharp from "sharp";

import { TEAM_IMAGE_SIZES, type TeamImageKind } from "@/lib/validations/team";

// Server-side checks and re-encode of team images (schema.md 8, teckstack.md 7): the browser
// already square-cropped and resized them; here we refuse anything that isn't a real JPEG, PNG or
// WebP, make the square exact (512 logo, 800 jersey) and write a fresh WebP, which also drops
// metadata. Logos keep their transparency.

/** Generous ceiling for a cropped 800 px WebP; the bucket itself allows 10 MB. */
export const MAX_TEAM_IMAGE_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_PIXELS = 50_000_000;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

export class TeamImageRejectedError extends Error {}

export const TEAM_IMAGE_BUCKETS: Record<TeamImageKind, "team-logos" | "team-jerseys"> = {
  logo: "team-logos",
  jersey: "team-jerseys",
};

/** `{team_id}/{uuid}.webp` (schema.md 8). */
export function teamImagePath(teamId: string): string {
  return `${teamId}/${crypto.randomUUID()}.webp`;
}

export async function reencodeTeamImage(kind: TeamImageKind, input: Buffer): Promise<Buffer> {
  if (input.byteLength === 0 || input.byteLength > MAX_TEAM_IMAGE_BYTES) {
    throw new TeamImageRejectedError("The image is too big.");
  }
  const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .metadata()
    .catch(() => {
      throw new TeamImageRejectedError("That file isn't an image we can use.");
    });
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new TeamImageRejectedError("Use a JPG, PNG or WebP image.");
  }
  const side = TEAM_IMAGE_SIZES[kind];
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width: side, height: side, fit: "cover", withoutEnlargement: false })
    .webp({ quality: 88 })
    .toBuffer();
}
