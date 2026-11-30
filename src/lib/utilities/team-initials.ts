// Initials for a team with no short name (design.md 8.8): the first letter of each word, at most
// 3 ("Green Valley Rovers" → "GVR"); a one-word name uses its first 3 letters ("Phoenix" → "PHO").
// Shared by the card's no-logo shield, TeamBadge and scoreboards.

const ALPHANUMERIC = /[\p{L}\p{N}]/gu;

export function teamInitials(teamName: string): string {
  // Words that contain at least one letter or digit ("FC", "1961"), ignoring stray punctuation.
  const words = teamName
    .split(/\s+/)
    .map((word) => word.match(ALPHANUMERIC)?.join("") ?? "")
    .filter((word) => word.length > 0);

  if (words.length === 0) return "";
  if (words.length === 1) return [...words[0]].slice(0, 3).join("").toUpperCase();
  return words
    .slice(0, 3)
    .map((word) => [...word][0])
    .join("")
    .toUpperCase();
}
