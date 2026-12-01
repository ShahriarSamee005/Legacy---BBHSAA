// Readable text on a team colour (design.md 3.4): white if white has contrast ≥ 4.5:1 on the
// colour, otherwise navy-900.

export const NAVY_900 = "#0C183C";
const WHITE = "#FFFFFF";

/** Parses `#rgb` or `#rrggbb` (case-insensitive). Returns null for anything else. */
export function parseHex(hex: string): [number, number, number] | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!match) return null;
  let digits = match[1];
  if (digits.length === 3) digits = [...digits].map((d) => d + d).join("");
  const n = Number.parseInt(digits, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** WCAG 2 relative luminance of an sRGB colour. */
export function relativeLuminance([r, g, b]: [number, number, number]): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** WCAG 2 contrast ratio between two hex colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) throw new Error(`Not a hex colour: ${!ca ? a : b}`);
  const la = relativeLuminance(ca);
  const lb = relativeLuminance(cb);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** White or navy-900, whichever design.md 3.4 picks for text on `background`. */
export function readableTextOn(background: string): string {
  return contrastRatio(WHITE, background) >= 4.5 ? WHITE : NAVY_900;
}

/**
 * design.md 3.4 "Dark team colours on navy": a colour with contrast < 3:1 against navy-900 gets a
 * 1 px rgba(255,255,255,.35) outline wherever it's drawn as a shape (badge, colour bar).
 */
export function needsOutlineOnNavy(color: string): boolean {
  return contrastRatio(color, NAVY_900) < 3;
}

export const NAVY_OUTLINE = "rgba(255,255,255,.35)";

/** `#abc` / `abc` / `#AABBCC` → `#AABBCC` (the form the database accepts), or null. */
export function normalizeHex(hex: string): string | null {
  const rgb = parseHex(hex);
  if (!rgb) return null;
  return `#${rgb
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** `#RRGGBB` of one pixel's RGB values (for the eyedropper). */
export function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}
