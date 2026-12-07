import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { getCardNumbers } from "@/features/player-cards/card-data";
import { cardStatValues } from "@/features/player-cards/card-stats";
import type { PlayerCardProps } from "@/features/player-cards/player-card";
import { cardTeamProps } from "@/lib/utilities/player-teams";

import { categoryInfo, LEADERBOARD_CATEGORIES, type LeaderboardCategory } from "./categories";
import { LeaderboardList, LeaderboardSkeleton } from "./leaderboard-list";
import { getLeaderboard, type LeaderboardEntry } from "./queries";

// The tournament page's Leaderboards tab (appflow.md 1 ?tab=leaderboards; design.md 11.1; prd.md
// R8; step 4.3): category chips (?category=, Goals by default) over the top 10 of that category.
// The chips are URL filters: the tapped chip turns on at once and the list dims until the new
// one arrives (design.md 11.5 "Filters").

function CategoryChips({ category }: { category: LeaderboardCategory }) {
  return (
    <FilterChips
      name="category"
      label="Leaderboard"
      value={category}
      options={LEADERBOARD_CATEGORIES.map(({ value, label }) => ({ value, label }))}
    />
  );
}

/** Mini cards for the top 3 (step 4.4): the leaderboard's team, the card's own numbers. */
async function podiumCards(
  entries: LeaderboardEntry[],
): Promise<Record<string, Omit<PlayerCardProps, "width" | "variant">>> {
  const top = entries.slice(0, 3);
  const numbers = await getCardNumbers(top.map((entry) => entry.personId));
  const cards: Record<string, Omit<PlayerCardProps, "width" | "variant">> = {};
  for (const entry of top) {
    const card = numbers.get(entry.personId);
    if (!card?.position) continue;
    cards[entry.personId] = {
      name: entry.fullName,
      ...cardTeamProps(entry.team),
      position: card.position,
      rating: card.rating,
      batchYear: card.batchYear,
      photo: card.photo,
      stats: cardStatValues(card.position, card.career),
    };
  }
  return cards;
}

export async function LeaderboardsTab({
  tournamentId,
  category,
}: {
  tournamentId: string;
  category: LeaderboardCategory;
}) {
  const entries = await getLeaderboard(tournamentId, category);
  const miniCards = await podiumCards(entries);
  const info = categoryInfo(category);
  return (
    <div className="group flex flex-col gap-4">
      <CategoryChips category={category} />
      <div className="transition-opacity duration-[120ms] group-has-data-pending:opacity-50">
        {entries.length === 0 ? (
          <EmptyState message={`${info.empty} The leaderboard fills in as matches finish.`} />
        ) : (
          <LeaderboardList
            entries={entries}
            unit={info.label}
            label={`${info.label} leaderboard`}
            podium
            miniCards={miniCards}
          />
        )}
      </div>
    </div>
  );
}

/** Shown while the Leaderboards tab loads. */
export function LeaderboardsTabSkeleton({ category }: { category: LeaderboardCategory }) {
  return (
    <div className="flex flex-col gap-4">
      <CategoryChips category={category} />
      <LeaderboardSkeleton />
    </div>
  );
}
