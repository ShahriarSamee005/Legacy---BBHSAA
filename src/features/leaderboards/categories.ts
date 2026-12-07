// Leaderboard categories (prd.md R8; schema.md 5 `v_leaderboards`; design.md 11.1 chips; step
// 4.3). The keys are the view's `category` values; the labels are the design's chip names.

export const LEADERBOARD_CATEGORIES = [
  { value: "goals", label: "Goals", empty: "No goals yet." },
  { value: "assists", label: "Assists", empty: "No assists yet." },
  { value: "saves", label: "Saves", empty: "No saves yet." },
  { value: "clean_sheets", label: "Clean sheets", empty: "No clean sheets yet." },
  { value: "motm", label: "MOM", empty: "No Man of the Match awards yet." },
  { value: "best_defender", label: "Best Defender", empty: "No Best Defender awards yet." },
] as const;

export type LeaderboardCategory = (typeof LEADERBOARD_CATEGORIES)[number]["value"];

export const DEFAULT_CATEGORY: LeaderboardCategory = "goals";

/** The category in the URL, or Goals for anything unknown. */
export function parseCategory(value: unknown): LeaderboardCategory {
  return (
    LEADERBOARD_CATEGORIES.find((category) => category.value === value)?.value ?? DEFAULT_CATEGORY
  );
}

export function categoryInfo(category: LeaderboardCategory) {
  return LEADERBOARD_CATEGORIES.find((candidate) => candidate.value === category)!;
}
