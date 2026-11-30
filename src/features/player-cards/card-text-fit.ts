// Long name and long team name rules (design.md 8.8), worked out without measuring the DOM so the
// card is right on the server and on first paint.
//
// Widths: advance widths of Barlow Condensed italic at 100 px for printable ASCII, measured with
// canvas measureText from the app's next/font file (identical to the fonts embedded in
// docs/card-mock.html). Summing advances ignores kerning, which only makes text narrower, so the
// estimate errs on the safe side. card.css also caps both lines with max-width + ellipsis.

const ASCII =
  " !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~";

// prettier-ignore
const W600 = [19.4,26.1,29.7,58.8,42.1,74.8,56.4,14.7,27.1,27.1,35,42.6,19.3,31.5,20.5,37.5,43.6,26.6,41.3,41.3,44.6,41.5,41.6,38.1,42.1,41.1,24.5,21.2,42.6,42.6,42.6,40.1,73.6,44.3,44.8,44.4,45.8,42.2,40.2,44.8,46.3,21.8,42.9,46.3,40.3,52.2,49.2,45.3,44.3,44.1,44.8,42.1,43.9,46.4,45.7,64.5,44.7,44.3,39.4,32,37.5,32,40.1,39.3,19.9,42.4,42.4,41,42.4,41.3,28.2,41.8,42.5,20.8,20.4,42,19.3,64.5,42.5,41.9,42.8,42.8,30.4,38.6,27.4,42.5,40.3,57.5,40.4,39.1,35.7,30.9,16.6,30.9,46.5];
// prettier-ignore
const W700 = [19.4,27.1,33.5,59.7,43.1,74.3,58.4,16.5,30.2,30.2,35.1,42.5,20.4,32.1,21.7,40.3,43.9,27.6,42.5,42.3,46.9,42.6,42.7,39.5,42.7,42.2,26.7,22.5,42.5,42.5,42.5,42.4,73.7,46.8,45.6,45,46.2,42.5,40.8,45.3,46.6,22.3,43.9,47.6,41.3,53.1,49.9,45.8,45.1,44.7,45.7,43.1,45.4,46.5,47.4,66.8,46.1,46,40,33.4,40.3,33.4,41,40.8,21.3,43.2,43.2,42.1,43.2,42.3,28.9,42.8,43.3,21.2,21,43.6,20.3,65.5,43.3,42.9,43.5,43.5,31.5,39.9,28.2,43.3,42.2,59.5,42.6,41,36.2,33.4,18,33.4,47.5];

/** Used for characters outside the table that don't reduce to ASCII (as wide as a "W"). */
const UNKNOWN_WIDTH = 67;

export type CardFontWeight = 600 | 700;

function advance(char: string, table: readonly number[]): number {
  let index = ASCII.indexOf(char);
  if (index === -1) {
    // "é" → "e" + accent: measure the base letter.
    const base = char.normalize("NFD")[0];
    index = base ? ASCII.indexOf(base) : -1;
  }
  return index === -1 ? UNKNOWN_WIDTH : table[index];
}

/** Estimated width in px of `text` in Barlow Condensed italic at `size` px. */
export function textWidth(text: string, size: number, weight: CardFontWeight): number {
  const table = weight === 700 ? W700 : W600;
  let total = 0;
  for (const char of text) total += advance(char, table);
  return (total * size) / 100;
}

export type FittedText = {
  text: string;
  /** Font size in base card px. */
  size: number;
  /** True when even the smallest size doesn't fit: card.css cuts it with an ellipsis. */
  truncated: boolean;
};

/** Largest whole size from `max` down to `min` at which `text` fits, or null. */
function largestFit(
  text: string,
  max: number,
  min: number,
  limit: number,
  weight: CardFontWeight,
): number | null {
  for (let size = max; size >= min; size--) {
    if (textWidth(text, size, weight) <= limit) return size;
  }
  return null;
}

export const NAME_MAX_WIDTH = 300;
export const TEAM_MAX_WIDTH = 225;

/** design.md 8.8: shrink 32 → 24 px; still too long → first + last name; then ellipsis. */
export function fitName(fullName: string): FittedText {
  const name = fullName.trim().replace(/\s+/g, " ");
  const size = largestFit(name, 32, 24, NAME_MAX_WIDTH, 700);
  if (size !== null) return { text: name, size, truncated: false };

  const words = name.split(" ");
  const short = words.length > 2 ? `${words[0]} ${words[words.length - 1]}` : name;
  const shortSize = largestFit(short, 32, 24, NAME_MAX_WIDTH, 700);
  if (shortSize !== null) return { text: short, size: shortSize, truncated: false };
  return { text: short, size: 24, truncated: true };
}

/** design.md 8.8: shrink 20 → 16 px, then ellipsis. */
export function fitTeamName(teamName: string): FittedText {
  const name = teamName.trim().replace(/\s+/g, " ");
  const size = largestFit(name, 20, 16, TEAM_MAX_WIDTH, 600);
  if (size !== null) return { text: name, size, truncated: false };
  return { text: name, size: 16, truncated: true };
}
