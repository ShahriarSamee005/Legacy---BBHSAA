import "server-only";

import sharp from "sharp";

// Server-side checks and re-encode of the card photo files (teckstack.md 7 step 5, schema.md 8).
// The browser already resized them; here we refuse anything that isn't a real JPEG/PNG/WebP and
// write fresh files, which also drops metadata such as GPS location.

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // the avatars bucket limit
const MAX_INPUT_PIXELS = 50_000_000; // refuses decompression bombs
const ORIGINAL_MAX = 1600;
const CUTOUT_MAX = 1200;
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);

export class PhotoRejectedError extends Error {}

async function checked(input: Buffer) {
  if (input.byteLength === 0 || input.byteLength > MAX_UPLOAD_BYTES) {
    throw new PhotoRejectedError("The photo is too big.");
  }
  const metadata = await sharp(input, { limitInputPixels: MAX_INPUT_PIXELS })
    .metadata()
    .catch(() => {
      throw new PhotoRejectedError("That file isn't a photo we can use.");
    });
  if (!metadata.format || !ALLOWED_FORMATS.has(metadata.format)) {
    throw new PhotoRejectedError("Use a JPG or PNG photo.");
  }
  return metadata;
}

/** Original: upright, ≤ 1600 px long side, WebP. */
export async function reencodeOriginal(input: Buffer): Promise<Buffer> {
  await checked(input);
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ width: ORIGINAL_MAX, height: ORIGINAL_MAX, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 85 })
    .toBuffer();
}

/** Cut-out: a PNG with transparency, ≤ 1200 px long side. */
export async function reencodeCutout(input: Buffer): Promise<Buffer> {
  const metadata = await checked(input);
  if (metadata.format !== "png" || !metadata.hasAlpha) {
    throw new PhotoRejectedError("The cut-out must be a transparent PNG.");
  }
  return sharp(input, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .resize({ width: CUTOUT_MAX, height: CUTOUT_MAX, fit: "inside", withoutEnlargement: true })
    .png({ compressionLevel: 9 })
    .toBuffer();
}
