import { describe, expect, it } from "vitest";

import { centredFit, fitToFace } from "./auto-fit";
import { cropFromArea, cropStyle, isCardCrop, PHOTO_BOX_ASPECT, type CardCrop } from "./card-crop";

/**
 * What the browser shows for a crop (CSS: object-fit cover + object-position + scale around the
 * same point): the visible window as fractions of the photo. Used to prove the maths round-trips.
 */
function visibleWindow(imageW: number, imageH: number, crop: CardCrop) {
  const boxW = 572;
  const boxH = 650;
  const cover = Math.max(boxW / imageW, boxH / imageH);
  const W = imageW * cover; // rendered size before zoom
  const H = imageH * cover;
  // box coordinate of photo fraction u along x, after object-position and scale(zoom) at x·boxW
  const toImage = (boxCoord: number, p: number, size: number, box: number) => {
    const pivot = p * box;
    const beforeScale = pivot + (boxCoord - pivot) / crop.zoom; // undo the scale
    return (beforeScale - (box - size) * p) / size; // undo object-position
  };
  return {
    left: toImage(0, crop.x, W, boxW),
    right: toImage(boxW, crop.x, W, boxW),
    top: toImage(0, crop.y, H, boxH),
    bottom: toImage(boxH, crop.y, H, boxH),
  };
}

describe("cropFromArea (design.md 8.5)", () => {
  it("centred at zoom 1 is { 0.5, 0.5, 1 }", () => {
    const fit = centredFit(1200, 1600);
    expect(cropFromArea(fit.area, fit.zoom)).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
  });

  it("round-trips: the card shows exactly the window that was chosen", () => {
    // a landscape photo, window in the upper right at zoom 2
    const imageW = 1600;
    const imageH = 1000;
    const coverH = imageH; // landscape wider than the box: cover uses the full height
    const height = coverH / 2;
    const width = height * PHOTO_BOX_ASPECT;
    const area = {
      x: ((imageW - width - 100) / imageW) * 100,
      y: (50 / imageH) * 100,
      width: (width / imageW) * 100,
      height: (height / imageH) * 100,
    };
    const crop = cropFromArea(area, 2);
    const seen = visibleWindow(imageW, imageH, crop);
    expect(seen.left).toBeCloseTo(area.x / 100, 3);
    expect(seen.right).toBeCloseTo((area.x + area.width) / 100, 3);
    expect(seen.top).toBeCloseTo(area.y / 100, 3);
    expect(seen.bottom).toBeCloseTo((area.y + area.height) / 100, 3);
  });

  it("keeps values in range", () => {
    expect(cropFromArea({ x: 0, y: 0, width: 50, height: 50 }, 5)).toEqual({
      x: 0,
      y: 0,
      zoom: 3,
    });
  });
});

describe("cropStyle", () => {
  it("is centred with no transform for no crop", () => {
    expect(cropStyle(null)).toEqual({
      objectFit: "cover",
      objectPosition: "50% 50%",
      transform: undefined,
      transformOrigin: "50% 50%",
    });
  });

  it("scales around the anchor point", () => {
    expect(cropStyle({ x: 0.25, y: 0.1, zoom: 1.5 })).toMatchObject({
      objectPosition: "25% 10%",
      transform: "scale(1.5)",
      transformOrigin: "25% 10%",
    });
  });
});

describe("isCardCrop (same rules as set_card_photo)", () => {
  it("accepts a valid crop", () => {
    expect(isCardCrop({ x: 0, y: 1, zoom: 3 })).toBe(true);
  });
  it("rejects missing, extra, wrong-type or out-of-range values", () => {
    expect(isCardCrop({ x: 0.5, y: 0.5 })).toBe(false);
    expect(isCardCrop({ x: 0.5, y: 0.5, zoom: 1, extra: 1 })).toBe(false);
    expect(isCardCrop({ x: "0.5", y: 0.5, zoom: 1 })).toBe(false);
    expect(isCardCrop({ x: 0.5, y: 0.5, zoom: 0.9 })).toBe(false);
    expect(isCardCrop(null)).toBe(false);
  });
});

describe("auto-fit (design.md 9)", () => {
  it("puts the head in the head zone: crown at box y 125, about 190 of 650 tall, centred", () => {
    // a 1200 × 1600 portrait, face box 200 × 240 with its top at y 500
    const face = { x: 500, y: 500, width: 200, height: 240 };
    const fit = fitToFace(1200, 1600, face);
    const crop = cropFromArea(fit.area, fit.zoom);
    const seen = visibleWindow(1200, 1600, crop);
    const toBoxY = (imageY: number) =>
      ((imageY / 1600 - seen.top) / (seen.bottom - seen.top)) * 650;
    const toBoxX = (imageX: number) =>
      ((imageX / 1200 - seen.left) / (seen.right - seen.left)) * 572;

    const chin = face.y + face.height;
    const crown = chin - face.height * 1.6;
    expect(toBoxY(crown)).toBeCloseTo(125, 0);
    expect(toBoxY(chin) - toBoxY(crown)).toBeCloseTo(190, 0);
    expect(toBoxX(face.x + face.width / 2)).toBeCloseTo(286, 0);
  });

  it("keeps zoom within 1–3", () => {
    // a huge face (close selfie): would need zoom < 1
    expect(fitToFace(1000, 1000, { x: 100, y: 100, width: 800, height: 900 }).zoom).toBe(1);
    // a tiny face (far away): would need zoom > 3
    expect(fitToFace(4000, 3000, { x: 2000, y: 1000, width: 20, height: 24 }).zoom).toBe(3);
  });

  it("never moves the window off the photo", () => {
    const fit = fitToFace(1200, 1600, { x: 0, y: 0, width: 150, height: 180 });
    expect(fit.area.x).toBeGreaterThanOrEqual(0);
    expect(fit.area.y).toBeGreaterThanOrEqual(0);
    expect(fit.area.x + fit.area.width).toBeLessThanOrEqual(100.0001);
    expect(fit.area.y + fit.area.height).toBeLessThanOrEqual(100.0001);
  });

  it("centres a photo with no face at zoom 1", () => {
    const fit = centredFit(1600, 900);
    expect(fit.zoom).toBe(1);
    expect(fit.area.height).toBeCloseTo(100, 5);
    expect(fit.area.x + fit.area.width / 2).toBeCloseTo(50, 5);
  });
});
