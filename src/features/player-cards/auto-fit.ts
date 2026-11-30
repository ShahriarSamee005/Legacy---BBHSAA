import { MAX_ZOOM, PHOTO_BOX_ASPECT, type CropArea } from "./card-crop";

// Auto-fit (design.md 9, 8.5): place the head in the card's head zone.
// Head zone in photo-box coordinates (the box is 572 × 650 at card x 14, y 40):
//   centred on card x 300 → box x 286 (the middle), crown at card y ≈ 165 → box y 125,
//   head (crown to chin) ≈ 190 px tall.

const CROWN_Y = 125 / 650; // crown, as a fraction of the box height
const HEAD_HEIGHT = 190 / 650; // head height, as a fraction of the box height
/** Face Detector boxes cover brows to chin; the whole head is about 1.6× taller. */
export const HEAD_PER_FACE = 1.6;

export type FaceBox = { x: number; y: number; width: number; height: number }; // image px

export type FitResult = {
  /** Crop window as percentages of the image (react-easy-crop `initialCroppedAreaPercentages`). */
  area: CropArea;
  /** react-easy-crop zoom (1 = the photo just covers the box). */
  zoom: number;
};

/** The largest window of the box's shape that fits in the image (zoom 1, "cover"). */
function coverWindow(imageWidth: number, imageHeight: number) {
  if (imageWidth / imageHeight > PHOTO_BOX_ASPECT) {
    return { width: imageHeight * PHOTO_BOX_ASPECT, height: imageHeight };
  }
  return { width: imageWidth, height: imageWidth / PHOTO_BOX_ASPECT };
}

function toResult(
  imageWidth: number,
  imageHeight: number,
  left: number,
  top: number,
  width: number,
  height: number,
  coverHeight: number,
): FitResult {
  const x = Math.min(Math.max(left, 0), imageWidth - width);
  const y = Math.min(Math.max(top, 0), imageHeight - height);
  return {
    area: {
      x: (x / imageWidth) * 100,
      y: (y / imageHeight) * 100,
      width: (width / imageWidth) * 100,
      height: (height / imageHeight) * 100,
    },
    zoom: coverHeight / height,
  };
}

/** No face: the photo centred at zoom 1 (appflow.md 2a). */
export function centredFit(imageWidth: number, imageHeight: number): FitResult {
  const cover = coverWindow(imageWidth, imageHeight);
  return toResult(
    imageWidth,
    imageHeight,
    (imageWidth - cover.width) / 2,
    (imageHeight - cover.height) / 2,
    cover.width,
    cover.height,
    cover.height,
  );
}

/** Head in the head zone, zoom kept within 1–3 (a face too big at zoom 1 just stays bigger). */
export function fitToFace(imageWidth: number, imageHeight: number, face: FaceBox): FitResult {
  const cover = coverWindow(imageWidth, imageHeight);
  const head = face.height * HEAD_PER_FACE;
  const crown = face.y + face.height - head;
  const centreX = face.x + face.width / 2;

  // window height so the head takes HEAD_HEIGHT of it, then clamp to zoom 1–3
  let height = head / HEAD_HEIGHT;
  height = Math.min(height, cover.height);
  height = Math.max(height, cover.height / MAX_ZOOM);
  const width = height * PHOTO_BOX_ASPECT;

  return toResult(
    imageWidth,
    imageHeight,
    centreX - width / 2,
    crown - CROWN_Y * height,
    width,
    height,
    cover.height,
  );
}
