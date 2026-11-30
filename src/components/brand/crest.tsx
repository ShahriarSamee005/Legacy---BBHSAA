import Image from "next/image";

import { cn } from "@/lib/utils";

// Alumni Association crest (design.md 2). PNG for now; swap for the SVG when provided.
// Too detailed below ~64 px tall: use <BirdMark> for small sizes.
const SRC = "/brand/crest.png";
const RATIO = 309 / 360; // width / height of the source file

type CrestProps = {
  /** Height in px. The card uses 84; the login screen is larger. */
  height?: number;
  /** Load straight away when it's the main image above the fold (login, blocked screen). */
  eager?: boolean;
  className?: string;
};

export function Crest({ height = 84, eager = false, className }: CrestProps) {
  return (
    <Image
      src={SRC}
      width={Math.round(height * RATIO)}
      height={height}
      alt="Blue Bird High School Alumni Association, Sylhet crest"
      loading={eager ? "eager" : "lazy"}
      unoptimized
      className={cn("inline-block shrink-0 select-none", className)}
      draggable={false}
    />
  );
}
