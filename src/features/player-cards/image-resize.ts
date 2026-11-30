// Browser-side image work for the card photo step (teckstack.md 7 step 5, schema.md 8):
// original ≤ 1600 px long side (WebP where the browser can encode it), cut-out ≤ 1200 px PNG.
// The server re-encodes both with Sharp, so a browser that can't make WebP (older Safari) may
// send JPEG under the .webp path; the stored file ends up as real WebP either way.

export const ORIGINAL_MAX = 1600;
export const CUTOUT_MAX = 1200;
/** design.md 9 / prd.md P10: warn when the photo is under 600 px wide. */
export const SMALL_PHOTO_WIDTH = 600;
export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Size that fits inside `max` × `max`, never enlarged. */
export function fitInside(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function isAcceptedType(type: string): boolean {
  return (ACCEPTED_TYPES as readonly string[]).includes(type);
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the photo."))),
      type,
      quality,
    ),
  );
}

export type PreparedPhoto = {
  /** The original, upright and resized: what's uploaded and what everything else works from. */
  canvas: HTMLCanvasElement;
  blob: Blob;
  /** Width of the file the player picked (for the small-photo warning). */
  sourceWidth: number;
};

/** Decode the picked file (upright, following its EXIF orientation) and resize it. */
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitInside(bitmap.width, bitmap.height, ORIGINAL_MAX);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, size.width, size.height);

    let blob = await toBlob(canvas, "image/webp", 0.9);
    if (blob.type !== "image/webp") blob = await toBlob(canvas, "image/jpeg", 0.9);
    return { canvas, blob, sourceWidth: bitmap.width };
  } finally {
    bitmap.close();
  }
}

/** Resize a transparent cut-out canvas to ≤ 1200 px and encode it as PNG. */
export async function encodeCutout(cutout: HTMLCanvasElement): Promise<Blob> {
  const size = fitInside(cutout.width, cutout.height, CUTOUT_MAX);
  if (size.width === cutout.width && size.height === cutout.height) {
    return toBlob(cutout, "image/png");
  }
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  context.imageSmoothingQuality = "high";
  context.drawImage(cutout, 0, 0, size.width, size.height);
  return toBlob(canvas, "image/png");
}

/** A small square thumbnail of one face, for the "several faces" picker (design.md 9). */
export function faceThumbnail(
  source: HTMLCanvasElement,
  face: { x: number; y: number; width: number; height: number },
  size = 96,
): string {
  const side = Math.max(face.width, face.height) * 1.4;
  const cx = face.x + face.width / 2;
  const cy = face.y + face.height / 2;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  canvas
    .getContext("2d")
    ?.drawImage(source, cx - side / 2, cy - side / 2, side, side, 0, 0, size, size);
  return canvas.toDataURL("image/jpeg", 0.8);
}
