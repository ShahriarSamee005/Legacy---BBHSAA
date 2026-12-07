"use client";

import { PlayerAwards } from "@/features/statistics/player-awards";
import type { PlayerAward } from "@/features/statistics/queries";
import { CompletionStep } from "@/features/tournaments/completion-step";
import type { CompletionData } from "@/features/tournaments/queries";

// Tournament completion samples for /dev/design (step 5.3). Sample data: Save and Mark complete do
// nothing here.

const DATA: CompletionData = {
  candidates: [
    {
      personId: "c1",
      fullName: "Arif Rahman",
      teamName: "Blue Birds United",
      appearances: 4,
      goals: 0,
    },
    {
      personId: "c2",
      fullName: "Imran Hossain",
      teamName: "Night Owls FC",
      appearances: 4,
      goals: 6,
    },
    {
      personId: "c3",
      fullName: "Rahim Chowdhury",
      teamName: "Blue Birds United",
      appearances: 3,
      goals: 2,
    },
  ],
  awards: { best_player: { personId: "c3", note: "Ran the midfield" } },
  topScorer: { personId: "c2", fullName: "Imran Hossain", goals: 6 },
  liveMatches: 0,
  unplayedMatches: 1,
};

const AWARDS: PlayerAward[] = [
  {
    award: "golden_boot",
    label: "Golden Boot",
    note: "6 goals",
    tournament: { name: "Alumni Cup 2026", slug: "alumni-cup-2026", seasonYear: 2026 },
  },
  {
    award: "best_player",
    label: "Best Player",
    note: null,
    tournament: { name: "Winter Sixes", slug: "winter-sixes", seasonYear: 2025 },
  },
];

export function CompletionStepSamples() {
  return (
    <div className="grid gap-10 lg:grid-cols-2">
      <CompletionStep status="live" data={DATA} />
      <CompletionStep
        status="completed"
        data={{ ...DATA, awards: { ...DATA.awards, golden_boot: { personId: "c2", note: null } } }}
      />
    </div>
  );
}

export function PlayerAwardsSamples() {
  return <PlayerAwards awards={AWARDS} headingLevel={3} />;
}
