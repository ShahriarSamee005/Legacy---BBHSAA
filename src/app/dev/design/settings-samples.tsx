import { RatingPreview } from "@/features/administration/rating-preview";
import { RatingSettingsForm } from "@/features/administration/rating-settings-form";
import type { PreviewPlayer } from "@/features/administration/settings-queries";
import { DEFAULT_RATING_WEIGHTS, type MatchLine } from "@/features/statistics/rating";

// Rating settings samples for /dev/design (step 4.6; design.md 11.4). Sample players only:
// saving from here fails (you aren't an admin of anything real in the gallery).

const line = (overrides: Partial<MatchLine>): MatchLine => ({
  position: "MID",
  isStarter: true,
  goals: 0,
  assists: 0,
  ownGoals: 0,
  yellows: 0,
  reds: 0,
  saves: 0,
  cleanSheet: false,
  motm: false,
  bestDefender: false,
  ...overrides,
});

const base = {
  teamName: "Blue Birds United",
  teamLogoUrl: null,
  teamShortName: "BBU",
  teamColor: "#2460A8",
  photo: null,
};

const PLAYERS: PreviewPlayer[] = [
  {
    ...base,
    personId: "00000000-0000-4000-8000-000000000a01",
    name: "Keeper Sample",
    position: "GK",
    batchYear: 2010,
    stats: [5, 3, 21, 1, 3, 1],
    currentRating: 58,
    lines: Array.from({ length: 5 }, (_, i) =>
      line({ position: "GK", saves: 4, cleanSheet: i < 3, motm: i === 0 }),
    ),
  },
  {
    ...base,
    personId: "00000000-0000-4000-8000-000000000a02",
    name: "Striker Sample",
    position: "FWD",
    batchYear: 2016,
    stats: [5, 6, 2, 8, 2, 3],
    currentRating: 64,
    lines: Array.from({ length: 5 }, (_, i) =>
      line({ position: "FWD", goals: i % 2 === 0 ? 2 : 0, assists: i === 1 ? 2 : 0, motm: i < 2 }),
    ),
  },
  {
    ...base,
    personId: "00000000-0000-4000-8000-000000000a03",
    name: "New Sample",
    position: "DEF",
    batchYear: 2020,
    stats: [2, 1, 0, 0, 1, 0],
    currentRating: null,
    lines: [
      line({ position: "DEF", cleanSheet: true }),
      line({ position: "DEF", isStarter: false }),
    ],
  },
];

export function RatingPreviewSample() {
  return <RatingPreview players={PLAYERS} weights={DEFAULT_RATING_WEIGHTS} />;
}

export function RatingSettingsFormSample() {
  return <RatingSettingsForm initialWeights={DEFAULT_RATING_WEIGHTS} players={PLAYERS} />;
}

export function RatingSettingsEmptySample() {
  return <RatingSettingsForm initialWeights={DEFAULT_RATING_WEIGHTS} players={[]} />;
}
