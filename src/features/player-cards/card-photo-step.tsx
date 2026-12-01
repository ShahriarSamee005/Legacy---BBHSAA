"use client";

import { Camera, ImageUp, Loader2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import Cropper, { type Area } from "react-easy-crop";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

import { saveCardPhoto } from "./actions";
import { centredFit, fitToFace, type FaceBox, type FitResult } from "./auto-fit";
import { cropFromArea, MAX_ZOOM, MIN_ZOOM, PHOTO_BOX_ASPECT } from "./card-crop";
import {
  ACCEPTED_TYPES,
  encodeCutout,
  faceThumbnail,
  isAcceptedType,
  preparePhoto,
  SMALL_PHOTO_WIDTH,
} from "./image-resize";
import {
  cutOut,
  detectFacesQuick,
  detectMoreFaces,
  loadPhotoTools,
  sameBox,
  type PhotoTools,
} from "./photo-pipeline";
import { PlayerCard, type PlayerCardProps } from "./player-card";

// The card photo step (design.md 9, appflow.md 2a, prd.md P8–P10). Everything runs on the phone:
// pick → find the face → remove the background → adjust on the real card → save.
// Used by onboarding (as a page step) and /me (inside CardPhotoSheet).

export const PREVIEW_WIDTH = 320; // design.md 9: "the real card at 320 px wide"
const SCALE = PREVIEW_WIDTH / 600;
/** Photo box on the card (design.md 8.5), in preview px. */
const BOX = { left: 14 * SCALE, top: 40 * SCALE, width: 572 * SCALE, height: 650 * SCALE };
/** Head zone (design.md 8.5) inside the photo box, in preview px. */
const HEAD = { cx: 286 * SCALE, cy: 220 * SCALE, rx: 72 * SCALE, ry: 95 * SCALE };

export const STEP_TEXT = {
  tip: "Face the camera, shoulders in view, good light.",
  finding: "Finding you…",
  removing: "Removing background…",
  small: "Small photo, your card may look blurry.",
  noFace: "We couldn't find a face, position it yourself.",
  toolsFailed: "We couldn't remove the background on this phone. Position your photo yourself.",
  wrongType: "Use a JPG or PNG photo.",
  unreadable: "That file isn't a photo we can use.",
  uploadFailed: "Couldn't save your photo. Please try again.",
} as const;

type Photo = {
  original: { blob: Blob; url: string; width: number; height: number };
  cutout: { blob: Blob; url: string } | null;
  canvas: HTMLCanvasElement;
  faces: FaceBox[];
  thumbnails: string[];
  small: boolean;
  noFace: boolean;
  toolsFailed: boolean;
};

type Stage =
  { kind: "pick"; error?: string } | { kind: "working"; status: string } | { kind: "preview" };

type CardBase = Omit<PlayerCardProps, "photo" | "width" | "className">;

export type CardPhotoStepProps = {
  personId: string;
  /** Everything the card shows apart from the photo (name, team, position, batch, stats). */
  card: CardBase;
  /** Called after a successful save (/me closes its sheet, onboarding moves on). */
  onSaved?: () => void;
  /** Onboarding only: "Skip for now" (the card keeps the silhouette). */
  onSkip?: () => void;
};

const nextFrame = () => new Promise((resolve) => setTimeout(resolve, 0));

function fitFor(photo: Photo, faceIndex: number): FitResult {
  const { width, height } = photo.original;
  const face = photo.faces[faceIndex];
  return face ? fitToFace(width, height, face) : centredFit(width, height);
}

export function CardPhotoStep({ personId, card, onSaved, onSkip }: CardPhotoStepProps) {
  const [stage, setStage] = useState<Stage>({ kind: "pick" });
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [faceIndex, setFaceIndex] = useState(0);
  const [keepBackground, setKeepBackground] = useState(false);
  const [cropPoint, setCropPoint] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const [recutting, setRecutting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Bumped for each new photo: stale work for an older photo stops. */
  const run = useRef(0);
  /** Bumped for each cut-out remake (switching faces). */
  const cutRun = useRef(0);
  /** The player has moved, zoomed or picked a face: background results don't re-fit. */
  const touched = useRef(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  // free each preview image when it's replaced or the step closes
  const originalUrl = photo?.original.url;
  const cutoutUrl = photo?.cutout?.url;
  useEffect(() => {
    return () => {
      if (originalUrl) URL.revokeObjectURL(originalUrl);
    };
  }, [originalUrl]);
  useEffect(() => {
    return () => {
      if (cutoutUrl) URL.revokeObjectURL(cutoutUrl);
    };
  }, [cutoutUrl]);

  const fit = useMemo(() => (photo ? fitFor(photo, faceIndex) : null), [photo, faceIndex]);
  const cardCrop = area ? cropFromArea(area, zoom) : fit ? cropFromArea(fit.area, fit.zoom) : null;
  const mode = photo?.cutout && !keepBackground ? "cutout" : "original";
  const chosenFace = photo?.faces[faceIndex];
  const chosenKey = chosenFace ? `${chosenFace.x},${chosenFace.y}` : "none";

  function choose(input: "camera" | "gallery") {
    (input === "camera" ? cameraInput : galleryInput).current?.click();
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = ""; // picking the same file again still fires
    if (!file) return;
    if (!isAcceptedType(file.type)) {
      setStage({ kind: "pick", error: STEP_TEXT.wrongType });
      return;
    }

    const id = ++run.current;
    setSaveError(null);
    setStage({ kind: "working", status: STEP_TEXT.finding });
    await nextFrame();

    let prepared;
    try {
      prepared = await preparePhoto(file);
    } catch {
      if (id === run.current) setStage({ kind: "pick", error: STEP_TEXT.unreadable });
      return;
    }

    let faces: FaceBox[] = [];
    let closeUp = false;
    let tools: PhotoTools | null = null;
    let cutout: Photo["cutout"] = null;
    let toolsFailed = false;
    try {
      tools = await loadPhotoTools();
      if (id !== run.current) return;
      // quick search (whole photo); more faces are searched in the background (design.md 9)
      ({ faces, closeUp } = await detectFacesQuick(tools, prepared.canvas));
      setStage({ kind: "working", status: STEP_TEXT.removing });
      await nextFrame();
      // the cut-out is sharpest around the face it's made for (the largest one first)
      const blob = await encodeCutout(await cutOut(tools, prepared.canvas, faces[0]));
      cutout = { blob, url: URL.createObjectURL(blob) };
    } catch {
      toolsFailed = true; // design.md 9: manual crop with the original background
    }
    if (id !== run.current) {
      if (cutout) URL.revokeObjectURL(cutout.url);
      return;
    }

    setPhoto({
      original: {
        blob: prepared.blob,
        url: URL.createObjectURL(prepared.blob),
        width: prepared.canvas.width,
        height: prepared.canvas.height,
      },
      cutout,
      canvas: prepared.canvas,
      faces,
      thumbnails: faces.length > 1 ? faces.map((f) => faceThumbnail(prepared.canvas, f)) : [],
      small: prepared.sourceWidth < SMALL_PHOTO_WIDTH,
      noFace: !toolsFailed && faces.length === 0,
      toolsFailed,
    });
    setFaceIndex(0);
    setKeepBackground(false);
    setArea(null);
    setCropPoint({ x: 0, y: 0 });
    setZoom(1);
    touched.current = false;
    setStage({ kind: "preview" });

    if (tools && !toolsFailed && !closeUp) {
      void findMoreFaces(id, tools, prepared.canvas, faces);
    }
  }

  /** Background tile search (design.md 9): adds thumbnails; never moves a photo already placed. */
  async function findMoreFaces(
    id: number,
    tools: PhotoTools,
    canvas: HTMLCanvasElement,
    quick: FaceBox[],
  ) {
    let all: FaceBox[] | null = null;
    try {
      all = await detectMoreFaces(tools, canvas, quick, () => id !== run.current);
    } catch {
      return; // keep what the quick search found
    }
    if (!all || id !== run.current || all.length === quick.length) return;
    const faces = all;
    const thumbnails = faces.length > 1 ? faces.map((f) => faceThumbnail(canvas, f)) : [];
    setPhoto((current) =>
      current && current.canvas === canvas
        ? { ...current, faces, thumbnails, noFace: false }
        : current,
    );

    if (quick.length === 0 && !touched.current) {
      // nothing was found at first and the photo hasn't been moved: fit the largest face now
      setFaceIndex(0);
      setArea(null);
      setCropPoint({ x: 0, y: 0 });
      void recut(canvas, faces[0]!);
      return;
    }
    // keep the chosen face chosen (its place in the list may move)
    setFaceIndex((index) => {
      const chosen = quick[index];
      const next = chosen ? faces.findIndex((f) => sameBox(f, chosen)) : 0;
      return next >= 0 ? next : 0;
    });
  }

  /** Remake the cut-out around one person (sharper edges there). */
  async function recut(canvas: HTMLCanvasElement, face: FaceBox) {
    const id = ++cutRun.current;
    setRecutting(true);
    try {
      const tools = await loadPhotoTools();
      const blob = await encodeCutout(await cutOut(tools, canvas, face));
      if (id !== cutRun.current) return;
      // made outside the state update (React may run an updater twice in development)
      const url = URL.createObjectURL(blob);
      setPhoto((current) =>
        current && current.canvas === canvas && current.cutout
          ? { ...current, cutout: { blob, url } }
          : current,
      );
    } catch {
      // keep the current cut-out
    } finally {
      if (id === cutRun.current) setRecutting(false);
    }
  }

  function switchFace(index: number) {
    touched.current = true;
    setFaceIndex(index);
    setArea(null); // the cropper restarts from the new face's fit
    setCropPoint({ x: 0, y: 0 });
    const face = photo?.faces[index];
    if (photo?.cutout && face) void recut(photo.canvas, face);
  }

  async function save() {
    if (!photo || !cardCrop) return;
    setSaving(true);
    setSaveError(null);
    const supabase = createClient();
    const storage = supabase.storage.from("avatars");
    const name = crypto.randomUUID();
    const photoPath = `${personId}/${name}.webp`;
    // the cut-out is kept whenever there is one, so the card can switch modes later
    const cutoutPath = photo.cutout ? `${personId}/${name}-cutout.png` : null;
    const uploaded: string[] = [];
    try {
      const first = await storage.upload(photoPath, photo.original.blob, {
        contentType: photo.original.blob.type,
      });
      if (first.error) throw first.error;
      uploaded.push(photoPath);
      if (cutoutPath && photo.cutout) {
        const second = await storage.upload(cutoutPath, photo.cutout.blob, {
          contentType: "image/png",
        });
        if (second.error) throw second.error;
        uploaded.push(cutoutPath);
      }
    } catch {
      if (uploaded.length > 0) await storage.remove(uploaded);
      setSaving(false);
      setSaveError(STEP_TEXT.uploadFailed);
      return;
    }

    const result = await saveCardPhoto({ personId, photoPath, cutoutPath, mode, crop: cardCrop });
    if (!result.ok) {
      setSaving(false);
      setSaveError(result.error);
      return;
    }
    setSaving(false);
    onSaved?.();
  }

  const inputs = (
    <>
      <input
        ref={cameraInput}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        capture="user"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="photo-camera-input"
        onChange={handleFile}
      />
      <input
        ref={galleryInput}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        data-testid="photo-gallery-input"
        onChange={handleFile}
      />
    </>
  );

  if (stage.kind === "pick") {
    return (
      <div className="flex flex-col gap-4">
        {inputs}
        <div className="grid gap-3 sm:grid-cols-2">
          <Button size="lg" className="h-14 text-base" onClick={() => choose("camera")}>
            <Camera aria-hidden strokeWidth={1.75} />
            Take photo
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-14 text-base"
            onClick={() => choose("gallery")}
          >
            <ImageUp aria-hidden strokeWidth={1.75} />
            Choose from gallery
          </Button>
        </div>
        <p className="text-text-muted">{STEP_TEXT.tip}</p>
        {stage.error && <StepNote>{stage.error}</StepNote>}
        {onSkip && (
          <Button variant="ghost" size="lg" className="self-start" onClick={onSkip}>
            Skip for now
          </Button>
        )}
      </div>
    );
  }

  if (stage.kind === "working" || !photo || !fit || !cardCrop) {
    return (
      <PhotoWorking
        card={card}
        status={stage.kind === "working" ? stage.status : STEP_TEXT.finding}
      />
    );
  }

  const warnings: string[] = [];
  if (photo.small) warnings.push(STEP_TEXT.small);
  if (photo.noFace) warnings.push(STEP_TEXT.noFace);
  if (photo.toolsFailed) warnings.push(STEP_TEXT.toolsFailed);

  return (
    <div className="flex flex-col items-center gap-4">
      {inputs}

      {photo.thumbnails.length > 1 && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
            Which one is you?
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {/* left to right, as the people stand in the photo */}
            {photo.thumbnails
              .map((src, index) => ({ src, index, x: photo.faces[index]?.x ?? 0 }))
              .sort((a, b) => a.x - b.x)
              .map(({ src, index }, position) => (
                <button
                  key={src}
                  type="button"
                  aria-pressed={index === faceIndex}
                  aria-label={`Face ${position + 1}`}
                  onClick={() => switchFace(index)}
                  className={cn(
                    "size-12 overflow-hidden rounded-full border-2 border-transparent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    index === faceIndex && "border-primary",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a data URL thumbnail */}
                  <img src={src} alt="" className="size-full object-cover" />
                </button>
              ))}
          </div>
        </div>
      )}

      <div className="relative" style={{ width: PREVIEW_WIDTH }} data-testid="photo-preview">
        <PlayerCard
          {...card}
          width={PREVIEW_WIDTH}
          photo={{
            url: mode === "cutout" && photo.cutout ? photo.cutout.url : photo.original.url,
            mode,
            crop: cardCrop,
          }}
        />
        {/* invisible cropper over the photo box: drag, pinch, wheel (design.md 9) */}
        <div className="absolute touch-none" style={BOX} data-testid="photo-cropper">
          <Cropper
            // restart only for a new photo or a different face (not when the list grows)
            key={`${photo.original.url}-${chosenKey}`}
            image={photo.original.url}
            crop={cropPoint}
            zoom={zoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            aspect={PHOTO_BOX_ASPECT}
            objectFit="cover"
            showGrid={false}
            initialCroppedAreaPercentages={fit.area}
            onCropChange={setCropPoint}
            onZoomChange={setZoom}
            onCropAreaChange={(next) => setArea(next)}
            onInteractionStart={() => {
              touched.current = true;
              setDragging(true);
            }}
            onInteractionEnd={() => setDragging(false)}
            style={{
              containerStyle: { background: "transparent" },
              mediaStyle: { opacity: 0 },
              cropAreaStyle: { border: "none", boxShadow: "none", color: "transparent" },
            }}
            mediaProps={{ alt: "" }}
          />
          {dragging && (
            <svg
              aria-hidden
              className="pointer-events-none absolute inset-0"
              width={BOX.width}
              height={BOX.height}
            >
              <ellipse
                cx={HEAD.cx}
                cy={HEAD.cy}
                rx={HEAD.rx}
                ry={HEAD.ry}
                fill="none"
                stroke="rgba(255,255,255,.55)"
                strokeWidth={1.5}
                strokeDasharray="5 4"
              />
            </svg>
          )}
        </div>
      </div>

      <div className="flex w-full max-w-[320px] flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label htmlFor="photo-zoom">Zoom</Label>
          <Slider
            id="photo-zoom"
            aria-label="Zoom"
            min={MIN_ZOOM}
            max={MAX_ZOOM}
            step={0.01}
            value={[zoom]}
            onValueChange={([value]) => {
              if (typeof value !== "number") return;
              touched.current = true;
              setZoom(value);
            }}
            className="h-11"
          />
        </div>

        {photo.cutout && (
          <div className="flex min-h-11 items-center justify-between gap-4">
            <Label htmlFor="keep-background">Keep original background</Label>
            <Switch
              id="keep-background"
              checked={keepBackground}
              onCheckedChange={setKeepBackground}
            />
          </div>
        )}

        {warnings.map((text) => (
          <StepNote key={text}>{text}</StepNote>
        ))}
        {recutting && (
          <p role="status" className="flex items-center gap-2 text-text-muted">
            <Loader2 aria-hidden className="size-4 animate-spin" />
            {STEP_TEXT.removing}
          </p>
        )}
        {saveError && <StepNote>{saveError}</StepNote>}

        <div className="flex flex-col gap-2">
          <Button size="lg" onClick={save} disabled={saving || recutting}>
            {saving && <Loader2 aria-hidden className="animate-spin" />}
            {saving ? "Saving…" : "Save"}
          </Button>
          <Button size="lg" variant="outline" onClick={() => choose("gallery")} disabled={saving}>
            Choose another photo
          </Button>
          {onSkip && (
            <Button size="lg" variant="ghost" onClick={onSkip} disabled={saving}>
              Skip for now
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/** "Working" (design.md 9): the card with a shimmer over the photo box and the status text. */
export function PhotoWorking({ card, status }: { card: CardBase; status: string }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative" style={{ width: PREVIEW_WIDTH }}>
        <PlayerCard {...card} photo={null} width={PREVIEW_WIDTH} />
        <div
          aria-hidden
          className="pointer-events-none absolute animate-pulse overflow-hidden bg-linear-to-b from-sky-200/25 via-sky-200/10 to-transparent"
          style={BOX}
        />
      </div>
      <p role="status" aria-live="polite" className="flex items-center gap-2 text-text-muted">
        <Loader2 aria-hidden className="size-4 animate-spin" />
        {status}
      </p>
    </div>
  );
}

/** Onboarding step 3 (appflow.md 2): Save or Skip for now both go to `doneHref`. */
export function OnboardingPhotoStep({
  doneHref,
  ...props
}: Omit<CardPhotoStepProps, "onSaved" | "onSkip"> & { doneHref: string }) {
  const router = useRouter();
  const done = () => router.push(doneHref);
  return <CardPhotoStep {...props} onSaved={done} onSkip={done} />;
}

/** Amber inline note (design.md 9). */
export function StepNote({ children }: { children: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-md bg-warning/10 px-3 py-2 text-[15px] text-warning"
    >
      <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  );
}
