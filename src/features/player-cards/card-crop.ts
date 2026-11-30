import type { CSSProperties } from "react";

// card_crop (design.md 8.5, schema.md football_profiles.card_crop): { x, y, zoom }.
//   zoom 1–3: scale on top of "the photo fills (covers) the photo box".
//   x, y 0–1: where the photo is anchored (0 = its left/top edge at the box's left/top,
//             1 = its right/bottom edge at the box's right/bottom).
// Drawn as object-fit: cover + object-position x y + scale(zoom) around that same point, so no
// image size is needed at render time.

export type CardCrop = { x: number; y: number; zoom: number };

/** Photo box shape (design.md 8.5): 572 × 650. */
export const PHOTO_BOX_ASPECT = 572 / 650;
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3;

/** A crop window as percentages of the photo (react-easy-crop's `croppedArea`). */
export type CropArea = { x: number; y: number; width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const round4 = (value: number) => Math.round(value * 10000) / 10000;

/** Anchor along one axis: left edge L and width W of the window, as fractions of the photo. */
function anchor(start: number, size: number): number {
  if (size >= 0.9999) return 0.5; // the whole axis is visible: the anchor doesn't matter
  return clamp(start / (1 - size), 0, 1);
}

/**
 * The card_crop for a crop window (percentages) and react-easy-crop's zoom.
 * design.md 8.5: x = L / (1 − W), y = T / (1 − H), zoom = react-easy-crop's zoom.
 */
export function cropFromArea(area: CropArea, zoom: number): CardCrop {
  return {
    x: round4(anchor(area.x / 100, area.width / 100)),
    y: round4(anchor(area.y / 100, area.height / 100)),
    zoom: round4(clamp(zoom, MIN_ZOOM, MAX_ZOOM)),
  };
}

/** CSS for the photo <img> inside the card's photo box. `null` = centred, zoom 1. */
export function cropStyle(crop: CardCrop | null): CSSProperties {
  const { x, y, zoom } = crop ?? { x: 0.5, y: 0.5, zoom: 1 };
  const position = `${round4(x * 100)}% ${round4(y * 100)}%`;
  return {
    objectFit: "cover",
    objectPosition: position,
    transform: zoom === 1 ? undefined : `scale(${zoom})`,
    transformOrigin: position,
  };
}

/**
 * The card's photo from saved fields (schema.md 4.1): the cut-out in `cutout` mode (falling back
 * to the original if there's no cut-out), the original in `original` mode; null without a photo.
 */
export function savedCardPhoto(saved: {
  originalUrl: string | null;
  cutoutUrl: string | null;
  mode: "cutout" | "original";
  crop: unknown;
}): { url: string; mode: "cutout" | "original"; crop: CardCrop | null } | null {
  const crop = isCardCrop(saved.crop) ? saved.crop : null;
  if (saved.mode === "cutout" && saved.cutoutUrl) {
    return { url: saved.cutoutUrl, mode: "cutout", crop };
  }
  if (saved.originalUrl) return { url: saved.originalUrl, mode: "original", crop };
  return null;
}

/** True when `value` is a valid card_crop (same rules as set_card_photo). */
export function isCardCrop(value: unknown): value is CardCrop {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value).sort();
  if (keys.join(",") !== "x,y,zoom") return false;
  const { x, y, zoom } = value as Record<string, unknown>;
  return (
    typeof x === "number" &&
    typeof y === "number" &&
    typeof zoom === "number" &&
    x >= 0 &&
    x <= 1 &&
    y >= 0 &&
    y <= 1 &&
    zoom >= MIN_ZOOM &&
    zoom <= MAX_ZOOM
  );
}
