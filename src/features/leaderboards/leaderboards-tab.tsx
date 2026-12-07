import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";

import { categoryInfo, LEADERBOARD_CATEGORIES, type LeaderboardCategory } from "./categories";
import { LeaderboardList, LeaderboardSkeleton } from "./leaderboard-list";
import { getLeaderboard } from "./queries";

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

export async function LeaderboardsTab({
  tournamentId,
  category,
}: {
  tournamentId: string;
  category: LeaderboardCategory;
}) {
  const entries = await getLeaderboard(tournamentId, category);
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
