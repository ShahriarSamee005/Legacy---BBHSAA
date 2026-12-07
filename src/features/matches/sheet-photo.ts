import "server-only";

import sharp from "sharp";

// Team sheet photo (prd.md M5; schema.md 8 team-sheets; step 3.4): proof of the paper sheet. The
// browser resizes it to ≤ 1600 px first (Vercel rejects bodies over 4.5 MB); here we refuse
// anything that isn't a real image and write a fresh JPEG at `{match_id}/{team_id}.jpg`, which
// also drops metadata such as the phone's location. A new photo replaces the old one.

export const SHEET_PHOTO_BUCKET = "team-sheets";
export const MAX_SHEET_PHOTO_BYTES = 4 * 1024 * 1024;
const MAX_SIDE = 1600;
const MAX_INPUT_PIXELS = 50_000_000;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

export class SheetPhotoRejectedError extends Error {}

export function sheetPhotoPath(matchId: string, teamId: string): string {
  return `${matchId}/${teamId}.jpg`;
}

export async function reencodeSheetPhoto(input: Buffer): Promise<Buffer> {
  if (input.byteLength === 0 || input.byteLength > MAX_SHEET_PHOTO_BYTES) {
    throw new SheetPhotoRejectedError("The photo is too big.");
  }
  const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .metadata()
    .catch(() => {
      throw new SheetPhotoRejectedError("That file isn't a photo we can use.");
    });
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new SheetPhotoRejectedError("Use a JPG, PNG or WebP photo.");
  }
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width: MAX_SIDE, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();
}
