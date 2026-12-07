import "server-only";

import sharp from "sharp";

import { TOURNAMENT_IMAGE_SIZES, type TournamentImageKind } from "@/lib/validations/tournament";

// Server-side checks and re-encode of tournament images (schema.md 8; step 3.3), as for team
// images: the browser already cropped and resized them; here we refuse anything that isn't a real
// JPEG, PNG or WebP, make the size exact (512×512 logo, 1600×900 banner) and write a fresh WebP,
// which also drops metadata. The logo keeps its transparency.

/** Generous ceiling for a cropped 1600×900 WebP; the bucket itself allows 10 MB. */
export const MAX_TOURNAMENT_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_INPUT_PIXELS = 50_000_000;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

export const TOURNAMENT_MEDIA_BUCKET = "tournament-media";

export class TournamentImageRejectedError extends Error {}

/** `{tournament_id}/{uuid}.webp` (schema.md 8; the database checks the shape too). */
export function tournamentImagePath(tournamentId: string): string {
  return `${tournamentId}/${crypto.randomUUID()}.webp`;
}

export async function reencodeTournamentImage(
  kind: TournamentImageKind,
  input: Buffer,
): Promise<Buffer> {
  if (input.byteLength === 0 || input.byteLength > MAX_TOURNAMENT_IMAGE_BYTES) {
    throw new TournamentImageRejectedError("The image is too big.");
  }
  const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .metadata()
    .catch(() => {
      throw new TournamentImageRejectedError("That file isn't an image we can use.");
    });
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new TournamentImageRejectedError("Use a JPG, PNG or WebP image.");
  }
  const { width, height } = TOURNAMENT_IMAGE_SIZES[kind];
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width, height, fit: "cover", withoutEnlargement: false })
    .webp({ quality: 86 })
    .toBuffer();
}
