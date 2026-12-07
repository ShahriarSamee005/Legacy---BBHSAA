import type { ReactNode } from "react";

import { Crest } from "@/components/brand/crest";
import { Wordmark } from "@/components/brand/wordmark";

// The two shared-image layouts (design.md 8.9; step 4.5), drawn at their exact pixel size for the
// server's screenshot. Fixed colours: the images look the same whatever the viewer's theme.
//   story  1080 × 1920: radial navy background, the card's stripes at 50% strength, a soft sky
//          glow behind the card; the card 860 px wide, centred, its centre at y ≈ 900. No text.
//   og     1200 × 630: the same background; the card 560 px tall at x 80; crest + LEGACY + a line.

export const STORY_SIZE = { width: 1080, height: 1920 } as const;
export const OG_SIZE = { width: 1200, height: 630 } as const;
/** Card widths that give the design.md 8.9 sizes (the card is 600 × 944). */
export const STORY_CARD_WIDTH = 860;
export const OG_CARD_WIDTH = Math.round((560 * 600) / 944);

const BACKGROUND = [
  "radial-gradient(circle at 50% 47%, rgba(168,223,247,0.22), transparent 38%)",
  "repeating-linear-gradient(135deg, transparent 0 70px, rgba(168,223,247,0.035) 70px 140px)",
  "radial-gradient(circle at 50% 45%, #13224D, #070E22 70%)",
].join(", ");

export function StoryLayout({ card }: { card: ReactNode }) {
  const cardHeight = Math.round((STORY_CARD_WIDTH * 944) / 600);
  return (
    <div
      id="card-render"
      style={{
        position: "relative",
        width: STORY_SIZE.width,
        height: STORY_SIZE.height,
        overflow: "hidden",
        background: BACKGROUND,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: (STORY_SIZE.width - STORY_CARD_WIDTH) / 2,
          top: Math.round(900 - cardHeight / 2),
        }}
      >
        {card}
      </div>
    </div>
  );
}

export function OgLayout({ card }: { card: ReactNode }) {
  return (
    <div
      id="card-render"
      style={{
        position: "relative",
        width: OG_SIZE.width,
        height: OG_SIZE.height,
        overflow: "hidden",
        background: BACKGROUND.replace("circle at 50% 47%", "circle at 20% 50%"),
      }}
    >
      <div style={{ position: "absolute", left: 80, top: 35 }}>{card}</div>
      <div
        style={{
          position: "absolute",
          left: 520,
          right: 40,
          top: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 20,
          color: "#fff",
        }}
      >
        <Crest height={200} eager />
        <Wordmark className="text-[88px] leading-none" />
        <span style={{ font: "italic 600 32px var(--font-barlow-condensed)", color: "#A8DFF7" }}>
          Alumni football ID
        </span>
      </div>
    </div>
  );
}
