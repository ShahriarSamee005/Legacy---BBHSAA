"use client";

import { Pipette } from "lucide-react";
import { useId, useState, useSyncExternalStore, type PointerEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NAVY_900,
  needsOutlineOnNavy,
  normalizeHex,
  readableTextOn,
  rgbToHex,
} from "@/lib/utilities/color";
import { cn } from "@/lib/utils";
import { DEFAULT_TEAM_COLOR } from "@/lib/validations/team";

import type { TeamImage } from "./image-upload";

// Team colour (design.md 10.6 TeamColorPicker, 3.4): hex input + swatch (the native colour
// input) + an eyedropper over the uploaded logo / jersey, and a sample chip that shows the text
// colour the app will use on it. The eyedropper works on phones: tap the image to sample a pixel.
// Where the browser has the EyeDropper API (desktop Chromium) it's offered too.

export type ColorSample = { label: string; image: TeamImage };

type EyeDropperLike = { open: () => Promise<{ sRGBHex: string }> };

const subscribeNothing = () => () => {};

/** false on the server and until hydration, so both render the same; then the real answer. */
function useHasEyeDropper(): boolean {
  return useSyncExternalStore(
    subscribeNothing,
    () => "EyeDropper" in window,
    () => false,
  );
}

type TeamColorPickerProps = {
  /** The hex as typed (may be empty or half-typed); the form validates it. */
  value: string;
  onChange: (value: string) => void;
  samples?: ColorSample[];
  error?: string;
  disabled?: boolean;
  className?: string;
};

export function TeamColorPicker({
  value,
  onChange,
  samples = [],
  error,
  disabled,
  className,
}: TeamColorPickerProps) {
  const id = useId();
  const [sampling, setSampling] = useState<ColorSample | null>(null);
  const [eyeDropperFailed, setEyeDropperFailed] = useState(false);
  const eyeDropper = useHasEyeDropper();

  const shown = normalizeHex(value) ?? DEFAULT_TEAM_COLOR;
  const text = readableTextOn(shown);
  const outline = needsOutlineOnNavy(shown);

  const samplePixel = (event: PointerEvent<HTMLImageElement>) => {
    if (!sampling) return;
    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();
    const { canvas } = sampling.image;
    const x = Math.min(
      canvas.width - 1,
      Math.max(0, Math.floor(((event.clientX - rect.left) / rect.width) * canvas.width)),
    );
    const y = Math.min(
      canvas.height - 1,
      Math.max(0, Math.floor(((event.clientY - rect.top) / rect.height) * canvas.height)),
    );
    const data = canvas.getContext("2d")?.getImageData(x, y, 1, 1).data;
    if (!data) return;
    onChange(rgbToHex([data[0]!, data[1]!, data[2]!]));
  };

  const openEyeDropper = async () => {
    try {
      const picker = new (
        window as unknown as { EyeDropper: new () => EyeDropperLike }
      ).EyeDropper();
      const result = await picker.open();
      onChange(result.sRGBHex.toUpperCase());
    } catch {
      // cancelled with Escape, or refused: nothing to do
      setEyeDropperFailed(true);
    }
  };

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Label htmlFor={`${id}-hex`} className="text-[13px] font-medium tracking-[0.04em] uppercase">
        Team colour
      </Label>

      <div className="flex flex-wrap items-center gap-3">
        <label
          className="relative inline-flex size-11 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border focus-within:ring-3 focus-within:ring-ring/50"
          style={{ backgroundColor: shown }}
          title="Pick a colour"
        >
          <span className="sr-only">Pick a colour</span>
          <input
            type="color"
            aria-label="Pick a colour"
            value={shown}
            disabled={disabled}
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
          />
        </label>
        <Input
          id={`${id}-hex`}
          value={value}
          placeholder={DEFAULT_TEAM_COLOR}
          inputMode="text"
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          disabled={disabled}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : `${id}-hint`}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => {
            const hex = normalizeHex(value);
            if (hex) onChange(hex);
          }}
          className="w-32 font-mono uppercase"
        />
        <span
          data-testid="team-colour-chip"
          className={cn(
            "inline-flex h-11 items-center rounded-md px-3 font-display text-[15px] font-bold tracking-[0.04em] uppercase",
            outline && "dark:shadow-[0_0_0_1px_rgba(255,255,255,.35)]",
          )}
          style={{ backgroundColor: shown, color: text }}
        >
          Sample
        </span>
      </div>

      {(samples.length > 0 || eyeDropper) && (
        <div className="flex flex-wrap gap-2">
          {samples.map((sample) => (
            <Button
              key={sample.label}
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              aria-pressed={sampling?.label === sample.label}
              onClick={() => setSampling(sampling?.label === sample.label ? null : sample)}
            >
              <Pipette aria-hidden />
              Pick from {sample.label.toLowerCase()}
            </Button>
          ))}
          {eyeDropper && !eyeDropperFailed && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled}
              onClick={openEyeDropper}
            >
              <Pipette aria-hidden />
              Eyedropper
            </Button>
          )}
        </div>
      )}

      {sampling && (
        <div className="flex flex-col gap-2" data-testid="colour-sampler">
          <p className="text-xs text-text-muted">
            Tap the {sampling.label.toLowerCase()} where the colour is.
          </p>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL */}
          <img
            src={sampling.image.url}
            alt={`${sampling.label}: tap to pick a colour`}
            className="size-[240px] max-w-full cursor-crosshair touch-none rounded-md border border-border object-cover select-none"
            draggable={false}
            onPointerDown={samplePixel}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="self-start"
            onClick={() => setSampling(null)}
          >
            Done
          </Button>
        </div>
      )}

      {error ? (
        <p id={`${id}-error`} className="text-[13px] text-loss">
          {error}
        </p>
      ) : (
        <p id={`${id}-hint`} className="text-xs text-text-muted">
          Optional. Text on it will be {text === NAVY_900 ? "navy" : "white"}
          {outline ? ", with a light outline on dark backgrounds" : ""}.
        </p>
      )}
    </div>
  );
}
