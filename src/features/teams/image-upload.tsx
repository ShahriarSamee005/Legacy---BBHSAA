"use client";

import { ImageUp, Loader2, Trash2 } from "lucide-react";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type Ref,
} from "react";
import Cropper, { type Area } from "react-easy-crop";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { ACCEPTED_TYPES, fitInside, isAcceptedType } from "@/features/player-cards/image-resize";
import { cn } from "@/lib/utils";
import { TEAM_IMAGE_SIZES, type TeamImageKind } from "@/lib/validations/team";
import { TOURNAMENT_IMAGE_SIZES } from "@/lib/validations/tournament";

// Team logo / jersey upload (design.md 10.6 ImageUpload): pick → square crop → preview. Also the
// tournament logo (square) and banner (16:9, step 3.3).
// The crop is made in the browser at the final size (512 logo, 800 jersey, 1600×900 banner;
// schema.md 8) and handed to the form as a small WebP blob; the server re-encodes it with Sharp. The cropped canvas
// is kept so TeamColorPicker can sample a pixel from it (the eyedropper). Submitting the form while
// a crop is open uses the square on screen (`commitPending`), so a pick is never dropped (2.9).

export type TeamImage = {
  blob: Blob;
  /** Object URL of `blob`, for previews. Revoked by whoever replaces it. */
  url: string;
  canvas: HTMLCanvasElement;
};

const SOURCE_MAX = 1600;
const MIN_ZOOM = 1;
const MAX_ZOOM = 3;

export const IMAGE_UPLOAD_TEXT = {
  wrongType: "Use a JPG, PNG or WebP image.",
  unreadable: "That file isn't an image we can use.",
} as const;

type Source = { url: string; canvas: HTMLCanvasElement };

/** What is being uploaded: a team logo or jersey, or a tournament logo or banner. */
export type ImageUploadKind = TeamImageKind | "tournamentLogo" | "banner";

const SHAPES: Record<
  ImageUploadKind,
  {
    width: number;
    height: number;
    transparent: boolean;
    preview: { width: number; height: number };
  }
> = {
  logo: {
    width: TEAM_IMAGE_SIZES.logo,
    height: TEAM_IMAGE_SIZES.logo,
    transparent: true,
    preview: { width: 96, height: 96 },
  },
  jersey: {
    width: TEAM_IMAGE_SIZES.jersey,
    height: TEAM_IMAGE_SIZES.jersey,
    transparent: false,
    preview: { width: 128, height: 128 },
  },
  tournamentLogo: {
    ...TOURNAMENT_IMAGE_SIZES.logo,
    transparent: true,
    preview: { width: 96, height: 96 },
  },
  banner: {
    ...TOURNAMENT_IMAGE_SIZES.banner,
    transparent: false,
    preview: { width: 224, height: 126 },
  },
};

/** What the form can ask an ImageUpload before it submits. */
export type ImageUploadHandle = {
  /**
   * If a crop is still open, cut that square (as "Use this square" would), hand it to `onChange`
   * and return it; otherwise return undefined. Use the returned image straight away: the state
   * update reaches the form only on its next render.
   */
  commitPending: () => Promise<TeamImage | undefined>;
};

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Couldn't encode the image."))),
      type,
      quality,
    ),
  );
}

/** Decode the picked file upright and shrink it so the cropper stays quick on phones. */
async function decode(file: File): Promise<Source> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const size = fitInside(bitmap.width, bitmap.height, SOURCE_MAX);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is not available.");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, size.width, size.height);
    // PNG keeps a logo's transparency while it's being cropped
    const blob = await toBlob(canvas, "image/png");
    return { url: URL.createObjectURL(blob), canvas };
  } finally {
    bitmap.close();
  }
}

/** The chosen area, at the final size. Logos keep transparency (WebP, PNG fallback). */
async function cutArea(source: HTMLCanvasElement, area: Area, kind: ImageUploadKind) {
  const { width, height, transparent } = SHAPES[kind];
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available.");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, area.x, area.y, area.width, area.height, 0, 0, width, height);
  let blob = await toBlob(canvas, "image/webp", 0.88);
  if (blob.type !== "image/webp") {
    blob = await toBlob(canvas, transparent ? "image/png" : "image/jpeg", 0.9);
  }
  return { blob, url: URL.createObjectURL(blob), canvas };
}

type ImageUploadProps = {
  kind: ImageUploadKind;
  label: string;
  hint?: string;
  error?: string;
  value: TeamImage | null;
  onChange: (image: TeamImage | null) => void;
  /** The saved image (edit mode, Team tab), shown while no new one is picked. */
  currentUrl?: string | null;
  /** Remove on the saved image (edit mode); the form saves it as "no image". */
  onRemoveCurrent?: () => void;
  disabled?: boolean;
  className?: string;
  ref?: Ref<ImageUploadHandle>;
};

export function ImageUpload({
  kind,
  label,
  hint,
  error,
  value,
  onChange,
  currentUrl = null,
  onRemoveCurrent,
  disabled,
  className,
  ref,
}: ImageUploadProps) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<Source | null>(null);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [area, setArea] = useState<Area | null>(null);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // the decoded source is only needed while cropping
  useEffect(() => {
    if (!source) return;
    return () => URL.revokeObjectURL(source.url);
  }, [source]);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ""; // the same file can be picked again
    if (!file) return;
    setLocalError(null);
    if (!isAcceptedType(file.type)) {
      setLocalError(IMAGE_UPLOAD_TEXT.wrongType);
      return;
    }
    setBusy(true);
    try {
      setSource(await decode(file));
      setCrop({ x: 0, y: 0 });
      setZoom(MIN_ZOOM);
      setArea(null);
    } catch {
      setLocalError(IMAGE_UPLOAD_TEXT.unreadable);
    } finally {
      setBusy(false);
    }
  };

  const applyCrop = async (): Promise<TeamImage | undefined> => {
    if (!source || !area) return undefined;
    setBusy(true);
    try {
      const image = await cutArea(source.canvas, area, kind);
      if (value) URL.revokeObjectURL(value.url);
      onChange(image);
      setSource(null);
      return image;
    } catch {
      setLocalError(IMAGE_UPLOAD_TEXT.unreadable);
      return undefined;
    } finally {
      setBusy(false);
    }
  };

  useImperativeHandle(ref, () => ({ commitPending: applyCrop }));

  // A new pick is removed first (back to the saved image); then the saved image itself.
  const remove = () => {
    if (value) {
      URL.revokeObjectURL(value.url);
      onChange(null);
    } else {
      onRemoveCurrent?.();
    }
  };
  const shownUrl = value?.url ?? currentUrl;

  const message = error ?? localError;
  const shape = SHAPES[kind];
  const wide = shape.width !== shape.height;

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={`${id}-file`} className="text-[13px] font-medium tracking-[0.04em] uppercase">
        {label}
      </Label>
      <input
        ref={inputRef}
        id={`${id}-file`}
        type="file"
        accept={ACCEPTED_TYPES.join(",")}
        className="sr-only"
        disabled={disabled || busy}
        aria-describedby={message ? `${id}-error` : hint ? `${id}-hint` : undefined}
        aria-invalid={!!message}
        onChange={pick}
      />

      {source ? (
        <div className="flex flex-col gap-3" data-testid={`${kind}-cropper`}>
          <div
            className={cn(
              "relative mx-auto max-w-full touch-none overflow-hidden rounded-md bg-navy-900",
              wide ? "aspect-video w-[320px]" : "size-[280px]",
            )}
          >
            <Cropper
              image={source.url}
              crop={crop}
              zoom={zoom}
              minZoom={MIN_ZOOM}
              maxZoom={MAX_ZOOM}
              aspect={shape.width / shape.height}
              showGrid={false}
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropAreaChange={(_, pixels) => setArea(pixels)}
              style={{ containerStyle: { background: "transparent" } }}
              mediaProps={{ alt: "" }}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-zoom`}>Zoom</Label>
            <Slider
              id={`${id}-zoom`}
              aria-label="Zoom"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.01}
              value={[zoom]}
              onValueChange={([next]) => typeof next === "number" && setZoom(next)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void applyCrop()} disabled={busy || !area}>
              {busy && <Loader2 aria-hidden className="animate-spin" />}
              {wide ? "Use this crop" : "Use this square"}
            </Button>
            <Button type="button" variant="outline" onClick={() => setSource(null)} disabled={busy}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          {shownUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local object URL or a saved image
            <img
              src={shownUrl}
              alt={`${label} preview`}
              width={shape.preview.width}
              height={shape.preview.height}
              className="max-w-full rounded-md border border-border bg-navy-900 object-cover"
              style={shape.preview}
            />
          ) : (
            <div
              aria-hidden
              className="flex max-w-full items-center justify-center rounded-md border border-dashed border-border text-text-muted"
              style={shape.preview}
            >
              <ImageUp strokeWidth={1.5} className="size-7" />
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={disabled || busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? <Loader2 aria-hidden className="animate-spin" /> : <ImageUp aria-hidden />}
              {shownUrl ? "Change" : `Choose ${label.toLowerCase()}`}
            </Button>
            {(value || (currentUrl && onRemoveCurrent)) && (
              <Button type="button" variant="ghost" disabled={disabled || busy} onClick={remove}>
                <Trash2 aria-hidden />
                Remove
              </Button>
            )}
          </div>
        </div>
      )}

      {hint && !message && (
        <p id={`${id}-hint`} className="text-xs text-text-muted">
          {hint}
        </p>
      )}
      {message && (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-loss">
          {message}
        </p>
      )}
    </div>
  );
}
