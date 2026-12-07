import Link from "next/link";
import type { ReactNode } from "react";

import { LeaderboardList, LeaderboardSkeleton } from "./leaderboard-list";
import { getLeaderboard, getTopScorersTournament, HOME_TOP_SCORERS } from "./queries";

// Home Top scorers (appflow.md 11 item 5; design.md 11.1; prd.md D3; step 4.3): the top 5 scorers
// of the current or last tournament (rule in getTopScorersTournament), with a link to its
// leaderboards. Hidden when no tournament has a finished match yet.

function Heading({ children }: { children?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-display text-2xl font-bold">Top scorers</h2>
      {children}
    </div>
  );
}

export async function TopScorers() {
  const tournament = await getTopScorersTournament();
  if (!tournament) return null;
  const entries = await getLeaderboard(tournament.id, "goals", HOME_TOP_SCORERS);
  const href = `/tournaments/${tournament.slug}?tab=leaderboards`;
  return (
    <section aria-label="Top scorers" className="flex flex-col gap-3">
      <Heading>
        <Link
          href={href}
          className="shrink-0 text-[15px] font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          See all
        </Link>
      </Heading>
      <p className="-mt-2 text-[13px] text-text-muted">{tournament.name}</p>
      {entries.length === 0 ? (
        <p className="text-[15px] text-text-muted">No goals yet.</p>
      ) : (
        <LeaderboardList entries={entries} unit="Goals" label={`Top scorers, ${tournament.name}`} />
      )}
    </section>
  );
}

/** Shown while the top scorers load. */
export function TopScorersSkeleton() {
  return (
    <section aria-label="Top scorers" className="flex flex-col gap-3">
      <Heading />
      <LeaderboardSkeleton rows={3} />
    </section>
  );
}
