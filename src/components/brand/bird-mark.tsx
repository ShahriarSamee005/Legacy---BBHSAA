import Image from "next/image";

import { cn } from "@/lib/utils";

// The flying bird from the alumni crest (design.md 2), cut out of assets/brand/crest.png.
// Sharp up to ~64 px tall; swap for the SVG when the association provides it (design.md 14.1).
const SRC = "/brand/bird.png";
const RATIO = 107 / 89; // width / height of the source file

type BirdMarkProps = {
  /** Height in px. Common sizes: 24 (nav), 40 (spinner), 48–64 (empty states). */
  size?: number;
  /** True when text next to it already names the app (the image is then hidden from screen readers). */
  decorative?: boolean;
  className?: string;
};

export function BirdMark({ size = 24, decorative = false, className }: BirdMarkProps) {
  return (
    <Image
      src={SRC}
      width={Math.round(size * RATIO)}
      height={size}
      alt={decorative ? "" : "BBHSAAFT"}
      // Small static brand file: skip the image optimiser (saves Vercel Hobby's quota).
      unoptimized
      className={cn("inline-block shrink-0 select-none", className)}
      draggable={false}
    />
  );
}
