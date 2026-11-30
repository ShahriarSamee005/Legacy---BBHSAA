// MediaPipe in the browser (teckstack.md 7, design.md 9): Face Detector for auto-fit and the
// selfie Image Segmenter for the cut-out. Loaded lazily, only when the photo step needs it, from
// our own domain (public/mediapipe/). Any failure here falls back to a manual crop with the
// original background (design.md 9 "Photo tools didn't load").
import type { FaceDetector, ImageSegmenter } from "@mediapipe/tasks-vision";

import type { FaceBox } from "./auto-fit";

const WASM_PATH = "/mediapipe/wasm";
const FACE_MODEL = "/mediapipe/models/blaze_face_short_range.tflite";
const SELFIE_MODEL = "/mediapipe/models/selfie_segmenter.tflite";

export type PhotoTools = { faces: FaceDetector; segmenter: ImageSegmenter };
let loading: Promise<PhotoTools> | null = null;

type Region = { x: number; y: number; width: number; height: number };

/**
 * MediaPipe's wasm runtime prints status lines such as "INFO: Created TensorFlow Lite XNNPACK
 * delegate for CPU." through console.error. Drop exactly those "INFO:" lines while MediaPipe
 * runs, so real errors still show and the console stays clean (plan.md definition of done).
 */
async function quietInfo<T>(work: () => T | Promise<T>): Promise<T> {
  const original = console.error;
  console.error = (...args: unknown[]) => {
    if (typeof args[0] === "string" && args[0].startsWith("INFO:")) return;
    original(...args);
  };
  try {
    return await work();
  } finally {
    console.error = original;
  }
}

/** Loads the wasm runtime and both models once per page. */
export function loadPhotoTools(): Promise<PhotoTools> {
  if (!loading) {
    loading = quietInfo(async () => {
      const { FaceDetector, FilesetResolver, ImageSegmenter } =
        await import("@mediapipe/tasks-vision");
      const vision = await FilesetResolver.forVisionTasks(WASM_PATH);
      const [faces, segmenter] = await Promise.all([
        FaceDetector.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          minDetectionConfidence: 0.5,
        }),
        ImageSegmenter.createFromOptions(vision, {
          baseOptions: { modelAssetPath: SELFIE_MODEL, delegate: "CPU" },
          runningMode: "IMAGE",
          outputConfidenceMasks: true,
          outputCategoryMask: false,
        }),
      ]);
      return { faces, segmenter };
    });
    // a failed load may be a network blip: let the next photo try again
    loading.catch(() => {
      loading = null;
    });
  }
  return loading;
}

/** A region of the photo copied onto its own canvas, at most `maxSide` px on its long side. */
function crop(image: HTMLCanvasElement, region: Region, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(region.width, region.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(region.width * scale));
  canvas.height = Math.max(1, Math.round(region.height * scale));
  canvas
    .getContext("2d")
    ?.drawImage(
      image,
      region.x,
      region.y,
      region.width,
      region.height,
      0,
      0,
      canvas.width,
      canvas.height,
    );
  return { canvas, scale };
}

// ---------------------------------------------------------------- faces

type Scored = FaceBox & { score: number; fromTile: boolean };

const WHOLE_MIN_SCORE = 0.5;
/** Tiles find more false faces than the whole photo, so they need a higher score. */
const TILE_MIN_SCORE = 0.7;
/** A tile hit is checked again on a close crop around it and must score at least this. */
const RECHECK_MIN_SCORE = 0.6;
/**
 * A face at least this share of the photo's height means a close-up selfie: no tiles. Anything
 * smaller may be a group with people behind, so the tiles are searched.
 */
const CLOSE_UP_FACE = 0.3;
/** Faces this small next to the biggest are dropped (people far in the back stay in). */
const MIN_SIZE_VS_BIGGEST = 0.2;
/**
 * Square tiles searched besides the whole photo, as shares of the photo's short side. The
 * smallest makes a back-row face (≈ 4% of a phone photo's width) about a fifth of its tile.
 */
const TILE_SIDES = [0.5, 0.3, 0.2] as const;
/** Neighbouring tiles overlap by at least this share, so every face is whole in one of them. */
const TILE_OVERLAP = 0.4;
const MAX_TILE_SIDE = 640; // the detector shrinks its input to 128 px anyway
const TILE_EDGE = 2; // px: a box touching a tile's inner edge is a cut-off face

function overlap(a: FaceBox, b: FaceBox) {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return { iou: 0, ofSmaller: 0 };
  const inter = w * h;
  const areaA = a.width * a.height;
  const areaB = b.width * b.height;
  return { iou: inter / (areaA + areaB - inter), ofSmaller: inter / Math.min(areaA, areaB) };
}

/**
 * True when the detector's key points look like a face: eyes about level, the nose below the
 * eyes and the mouth below the nose, eyes a sensible distance apart for the box. Used for tile
 * hits, which are where false faces (a shoulder, a pattern) come from.
 */
function looksLikeFace(
  keypoints: readonly { x: number; y: number }[],
  box: { width: number },
  canvasWidth: number,
): boolean {
  const [rightEye, leftEye, nose, mouth] = keypoints;
  if (!rightEye || !leftEye || !nose || !mouth) return false;
  const eyeDistance = Math.hypot(leftEye.x - rightEye.x, leftEye.y - rightEye.y) * canvasWidth;
  const eyesY = (rightEye.y + leftEye.y) / 2;
  return (
    Math.abs(leftEye.y - rightEye.y) * canvasWidth < eyeDistance * 0.5 &&
    nose.y > eyesY &&
    mouth.y > nose.y &&
    eyeDistance > box.width * 0.2 &&
    eyeDistance < box.width * 0.75
  );
}

/** Detect inside one region of the photo and map the boxes back to photo pixels. */
function detectIn(
  tools: PhotoTools,
  image: HTMLCanvasElement,
  region: Region,
  minScore: number,
): Scored[] {
  const { canvas, scale } = crop(image, region, MAX_TILE_SIDE);
  const fromTile = region.width < image.width || region.height < image.height;
  const found: Scored[] = [];
  for (const detection of tools.faces.detect(canvas).detections) {
    const box = detection.boundingBox;
    const score = detection.categories[0]?.score ?? 0;
    if (!box || score < minScore) continue;
    if (fromTile && !looksLikeFace(detection.keypoints, box, canvas.width)) continue;
    const cutOff =
      (box.originX < TILE_EDGE && region.x > 0) ||
      (box.originY < TILE_EDGE && region.y > 0) ||
      (box.originX + box.width > canvas.width - TILE_EDGE &&
        region.x + region.width < image.width - 1) ||
      (box.originY + box.height > canvas.height - TILE_EDGE &&
        region.y + region.height < image.height - 1);
    if (cutOff) continue;
    found.push({
      x: region.x + box.originX / scale,
      y: region.y + box.originY / scale,
      width: box.width / scale,
      height: box.height / scale,
      score,
      fromTile,
    });
  }
  return found;
}

/**
 * True when `face` sits on a bigger person's shoulders or chest: the area under and beside that
 * person's face. A shoulder there looked like a face once; people standing behind show up above
 * or between the front row's heads, not on their bodies.
 */
function onSomeonesBody(face: FaceBox, others: FaceBox[]): boolean {
  const cx = face.x + face.width / 2;
  const cy = face.y + face.height / 2;
  return others.some(
    (other) =>
      other.height > face.height * 1.25 &&
      cx > other.x - other.width * 1.2 &&
      cx < other.x + other.width * 2.2 &&
      cy > other.y + other.height * 0.9 &&
      cy < other.y + other.height * 6,
  );
}

/** A tile hit, checked again on a close crop around it (a real face is found again, clearly). */
function recheck(tools: PhotoTools, image: HTMLCanvasElement, face: FaceBox): boolean {
  const side = Math.min(face.height * 3, image.width, image.height);
  const x = Math.min(Math.max(0, face.x + face.width / 2 - side / 2), image.width - side);
  const y = Math.min(Math.max(0, face.y + face.height / 2 - side / 2), image.height - side);
  const { canvas } = crop(image, { x, y, width: side, height: side }, MAX_TILE_SIDE);
  return tools.faces.detect(canvas).detections.some((detection) => {
    const box = detection.boundingBox;
    if (!box || (detection.categories[0]?.score ?? 0) < RECHECK_MIN_SCORE) return false;
    const cx = (box.originX + box.width / 2) / canvas.width;
    const cy = (box.originY + box.height / 2) / canvas.height;
    return cx > 0.3 && cx < 0.7 && cy > 0.3 && cy < 0.7;
  });
}

function sortBySize(faces: Scored[]): FaceBox[] {
  return faces
    .map(({ x, y, width: w, height: h }) => ({ x, y, width: w, height: h }))
    .sort((a, b) => b.width * b.height - a.width * a.height);
}

export type QuickFaces = {
  /** Faces in the whole photo, largest first (appflow.md 2a: "use the largest face"). */
  faces: FaceBox[];
  /** A close-up (one face taller than 30% of the photo): no background search needed. */
  closeUp: boolean;
};

/**
 * The quick search: the whole photo only. The card shows from this straight away; the tile
 * search (`detectMoreFaces`) then runs in the background unless it's a close-up (design.md 9).
 */
export function detectFacesQuick(tools: PhotoTools, image: HTMLCanvasElement): Promise<QuickFaces> {
  return quietInfo(() => {
    const { width, height } = image;
    const found = detectIn(tools, image, { x: 0, y: 0, width, height }, WHOLE_MIN_SCORE);
    const biggest = Math.max(0, ...found.map((f) => f.height));
    return { faces: sortBySize(found), closeUp: biggest >= height * CLOSE_UP_FACE };
  });
}

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * The background search. The short-range model sees its input at 128 px, so small faces (people
 * in the back of a group photo) are missed in the whole photo: search overlapping square tiles,
 * one at a time with a pause between, so dragging the photo stays smooth meanwhile.
 * A tile hit must score higher, look like a face, not sit on a bigger person's body and be found
 * again on a close crop; faces under a fifth of the biggest one are dropped and duplicates are
 * merged. The quick faces always stay, unchanged, so the chosen face keeps its box.
 * Returns every face, largest first, or null when `cancelled()` turns true (a new photo).
 */
export async function detectMoreFaces(
  tools: PhotoTools,
  image: HTMLCanvasElement,
  quick: FaceBox[],
  cancelled: () => boolean,
): Promise<FaceBox[] | null> {
  const { width, height } = image;
  // the quick faces win every merge (score above any detection)
  const found: Scored[] = quick.map((face) => ({ ...face, score: 2, fromTile: false }));

  for (const share of TILE_SIDES) {
    const side = Math.min(width, height) * share;
    const stride = side * (1 - TILE_OVERLAP);
    const cols = Math.max(1, Math.ceil((width - side) / stride) + 1);
    const rows = Math.max(1, Math.ceil((height - side) / stride) + 1);
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        await nextTask();
        if (cancelled()) return null;
        // spread evenly so the last tile ends at the photo's edge
        const x = cols === 1 ? (width - side) / 2 : ((width - side) * col) / (cols - 1);
        const y = rows === 1 ? (height - side) / 2 : ((height - side) * row) / (rows - 1);
        const region = { x, y, width: side, height: side };
        found.push(...(await quietInfo(() => detectIn(tools, image, region, TILE_MIN_SCORE))));
      }
    }
  }

  const merged: Scored[] = [];
  for (const face of found.sort((a, b) => b.score - a.score)) {
    const sameFace = merged.some((k) => {
      const { iou, ofSmaller } = overlap(k, face);
      return iou > 0.3 || ofSmaller > 0.6;
    });
    if (!sameFace) merged.push(face);
  }

  const kept: Scored[] = [];
  for (const face of merged) {
    if (face.fromTile) {
      await nextTask();
      if (cancelled()) return null;
      const others = merged.filter((other) => other !== face);
      if (onSomeonesBody(face, others)) continue;
      if (!(await quietInfo(() => recheck(tools, image, face)))) continue;
    }
    kept.push(face);
  }
  const top = Math.max(0, ...kept.map((f) => f.height));
  return sortBySize(kept.filter((f) => !f.fromTile || f.height >= top * MIN_SIZE_VS_BIGGEST));
}

/** Same face box (the quick faces come back from the background search unchanged). */
export function sameBox(a: FaceBox, b: FaceBox): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;
}

// ---------------------------------------------------------------- cut-out

/** Confidence that becomes fully transparent / fully opaque. Higher = tighter edge. */
const EDGE_LOW = 0.6;
const EDGE_HIGH = 0.9;
/** Final feather of the edge in photo px (teckstack.md 7: "softened 2–3 px"). */
const EDGE_FEATHER = 2;
const MAX_SEGMENT_SIDE = 1024;
/** Guided filter (edge snapping): working size, radius as a share of it, and smoothing. */
const GUIDE_MAX_SIDE = 1024;
const GUIDE_RADIUS = 0.008;
const GUIDE_EPS = 0.0008;

/** Mean over a (2r+1)² window, edges clamped. Two running-sum passes: O(pixels). */
function boxMean(src: Float32Array, w: number, h: number, r: number, out: Float32Array) {
  const row = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const base = y * w;
    let sum = 0;
    for (let x = 0; x <= Math.min(r, w - 1); x++) sum += src[base + x]!;
    for (let x = 0; x < w; x++) {
      const lo = x - r;
      const hi = x + r;
      row[base + x] = sum / (Math.min(w - 1, hi) - Math.max(0, lo) + 1);
      if (hi + 1 < w) sum += src[base + hi + 1]!;
      if (lo >= 0) sum -= src[base + lo]!;
    }
  }
  for (let x = 0; x < w; x++) {
    let sum = 0;
    for (let y = 0; y <= Math.min(r, h - 1); y++) sum += row[y * w + x]!;
    for (let y = 0; y < h; y++) {
      const lo = y - r;
      const hi = y + r;
      out[y * w + x] = sum / (Math.min(h - 1, hi) - Math.max(0, lo) + 1);
      if (hi + 1 < h) sum += row[(hi + 1) * w + x]!;
      if (lo >= 0) sum -= row[lo * w + x]!;
    }
  }
}

/**
 * Guided filter (He et al.) with the photo's brightness as the guide: the coarse mask edge moves
 * onto real edges in the photo, so a band of background next to the person (a light wall beside
 * a dark jacket) is dropped. Runs at ≤ 1024 px and writes the result back into `alpha`
 * (full-size RGBA, alpha channel only).
 */
function snapToEdges(image: HTMLCanvasElement, alpha: Uint8ClampedArray) {
  const { width, height } = image;
  const scale = Math.min(1, GUIDE_MAX_SIDE / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));
  const n = w * h;

  // guide: brightness at working size
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const workContext = work.getContext("2d", { willReadFrequently: true });
  if (!workContext) return;
  workContext.imageSmoothingQuality = "high";
  workContext.drawImage(image, 0, 0, w, h);
  const rgb = workContext.getImageData(0, 0, w, h).data;
  const guide = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    guide[i] = (0.299 * rgb[i * 4]! + 0.587 * rgb[i * 4 + 1]! + 0.114 * rgb[i * 4 + 2]!) / 255;
  }

  // mask: the full-size alpha, scaled down to working size
  const full = document.createElement("canvas");
  full.width = width;
  full.height = height;
  const fullContext = full.getContext("2d", { willReadFrequently: true });
  if (!fullContext) return;
  fullContext.putImageData(new ImageData(new Uint8ClampedArray(alpha), width, height), 0, 0);
  workContext.clearRect(0, 0, w, h);
  workContext.drawImage(full, 0, 0, w, h);
  const small = workContext.getImageData(0, 0, w, h).data;
  const mask = new Float32Array(n);
  for (let i = 0; i < n; i++) mask[i] = small[i * 4 + 3]! / 255;

  // the filter
  const r = Math.max(2, Math.round(Math.max(w, h) * GUIDE_RADIUS));
  const meanI = new Float32Array(n);
  const meanP = new Float32Array(n);
  const corr = new Float32Array(n);
  const tmp = new Float32Array(n);
  boxMean(guide, w, h, r, meanI);
  boxMean(mask, w, h, r, meanP);
  for (let i = 0; i < n; i++) tmp[i] = guide[i]! * mask[i]!;
  boxMean(tmp, w, h, r, corr); // mean(I·p)
  for (let i = 0; i < n; i++) tmp[i] = guide[i]! * guide[i]!;
  const meanII = new Float32Array(n);
  boxMean(tmp, w, h, r, meanII);
  const a = tmp; // reuse
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const variance = meanII[i]! - meanI[i]! * meanI[i]!;
    a[i] = (corr[i]! - meanI[i]! * meanP[i]!) / (variance + GUIDE_EPS);
    b[i] = meanP[i]! - a[i]! * meanI[i]!;
  }
  boxMean(a, w, h, r, meanI); // mean a
  boxMean(b, w, h, r, meanP); // mean b
  const result = workContext.createImageData(w, h);
  for (let i = 0; i < n; i++) {
    const q = meanI[i]! * guide[i]! + meanP[i]!;
    result.data[i * 4 + 3] = q <= 0 ? 0 : q >= 1 ? 255 : Math.round(q * 255);
  }

  // back to full size (smooth scaling), into `alpha`
  workContext.putImageData(result, 0, 0);
  fullContext.clearRect(0, 0, width, height);
  fullContext.imageSmoothingQuality = "high";
  fullContext.drawImage(work, 0, 0, width, height);
  alpha.set(fullContext.getImageData(0, 0, width, height).data);
}

/** Person confidence (0–255) for `region`, smoothly scaled into a full-size layer. */
function confidenceLayer(
  tools: PhotoTools,
  image: HTMLCanvasElement,
  region: Region,
): Uint8ClampedArray {
  const { canvas: input } = crop(image, region, MAX_SEGMENT_SIDE);
  const result = tools.segmenter.segment(input);
  try {
    const masks = result.confidenceMasks;
    if (!masks || masks.length === 0) throw new Error("No mask from the segmenter.");
    // selfie_segmenter has one output: the person's confidence
    const mask = masks[masks.length - 1]!;
    const confidence = mask.getAsFloat32Array();

    const small = document.createElement("canvas");
    small.width = mask.width;
    small.height = mask.height;
    const smallContext = small.getContext("2d");
    if (!smallContext) throw new Error("Canvas is not available.");
    const pixels = smallContext.createImageData(mask.width, mask.height);
    for (let i = 0; i < confidence.length; i++) {
      pixels.data[i * 4 + 3] = Math.round(confidence[i]! * 255);
    }
    smallContext.putImageData(pixels, 0, 0);

    const full = document.createElement("canvas");
    full.width = image.width;
    full.height = image.height;
    const fullContext = full.getContext("2d");
    if (!fullContext) throw new Error("Canvas is not available.");
    fullContext.imageSmoothingQuality = "high";
    fullContext.drawImage(small, region.x, region.y, region.width, region.height);
    return fullContext.getImageData(0, 0, image.width, image.height).data;
  } finally {
    result.close();
  }
}

/** The area around the chosen face that gets a second, sharper pass. */
function personRegion(image: HTMLCanvasElement, face: FaceBox): Region {
  const head = face.height * 1.6;
  const side = Math.min(head * 4.5, Math.max(image.width, image.height));
  const x = Math.max(0, face.x + face.width / 2 - side / 2);
  const y = Math.max(0, face.y + face.height - head * 1.4);
  return { x, y, width: Math.min(side, image.width - x), height: Math.min(side, image.height - y) };
}

/**
 * A transparent cut-out of the person, same size as `image`.
 * The selfie model works at 256 px, so on a whole photo its edge is coarse. With a face, the area
 * around that person gets a second pass of its own, blended in over the first. The confidence is
 * then tightened (EDGE_LOW → EDGE_HIGH) so less background is left around the person, and the
 * edge is feathered by a couple of px.
 */
function makeCutout(tools: PhotoTools, image: HTMLCanvasElement, face?: FaceBox) {
  const { width, height } = image;
  const alpha = confidenceLayer(tools, image, { x: 0, y: 0, width, height });

  if (face) {
    const region = personRegion(image, face);
    if (region.width * region.height < width * height * 0.9) {
      const fine = confidenceLayer(tools, image, region);
      const feather = Math.max(8, Math.min(region.width, region.height) * 0.08);
      const right = region.x + region.width;
      const bottom = region.y + region.height;
      const x0 = Math.floor(region.x);
      const y0 = Math.floor(region.y);
      const x1 = Math.min(width, Math.ceil(right));
      const y1 = Math.min(height, Math.ceil(bottom));
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          // weight 0 at the region's border (unless that border is the photo's edge) → 1 inside
          const w = Math.max(
            0,
            Math.min(
              1,
              region.x > 0 ? (x - region.x) / feather : 1,
              right < width - 1 ? (right - x) / feather : 1,
              region.y > 0 ? (y - region.y) / feather : 1,
              bottom < height - 1 ? (bottom - y) / feather : 1,
            ),
          );
          const i = (y * width + x) * 4 + 3;
          alpha[i] = alpha[i]! * (1 - w) + fine[i]! * w;
        }
      }
    }
  }

  // follow the photo's own edges (hair, shoulder against a wall), then tighten
  snapToEdges(image, alpha);

  // tighten: confidence below EDGE_LOW → transparent, above EDGE_HIGH → opaque
  const maskCanvas = document.createElement("canvas");
  maskCanvas.width = width;
  maskCanvas.height = height;
  const maskContext = maskCanvas.getContext("2d");
  if (!maskContext) throw new Error("Canvas is not available.");
  const maskPixels = maskContext.createImageData(width, height);
  const range = EDGE_HIGH - EDGE_LOW;
  for (let i = 3; i < alpha.length; i += 4) {
    const value = (alpha[i]! / 255 - EDGE_LOW) / range;
    maskPixels.data[i] = value <= 0 ? 0 : value >= 1 ? 255 : Math.round(value * 255);
  }
  maskContext.putImageData(maskPixels, 0, 0);

  const output = document.createElement("canvas");
  output.width = width;
  output.height = height;
  const context = output.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = "destination-in";
  context.filter = `blur(${EDGE_FEATHER}px)`;
  context.drawImage(maskCanvas, 0, 0);
  context.filter = "none";
  context.globalCompositeOperation = "source-over";
  return output;
}

/** Cut-out of the person; with `face`, the edges around that person are sharper. */
export function cutOut(
  tools: PhotoTools,
  image: HTMLCanvasElement,
  face?: FaceBox,
): Promise<HTMLCanvasElement> {
  return quietInfo(() => makeCutout(tools, image, face));
}
