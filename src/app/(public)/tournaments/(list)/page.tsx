import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { listPublicTournaments } from "@/features/tournaments/public-queries";
import { TournamentTile } from "@/features/tournaments/tournament-tile";

export const metadata: Metadata = {
  title: "Tournaments · Legacy",
};

// /tournaments (appflow.md 1; design.md 11.1; step 3.6): published tournaments, split into Live ·
// Upcoming · Completed (?status=). Without a choice it opens on the first one that has any. It
// sits in a (list) route group so /tournaments/[slug]'s loading skeleton doesn't cover it.

const SEGMENTS = [
  { value: "live", label: "Live" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
] as const;
type Segment = (typeof SEGMENTS)[number]["value"];

const EMPTY: Record<Segment, string> = {
  live: "No tournament is live right now.",
  upcoming: "No upcoming tournaments.",
  completed: "No completed tournaments yet.",
};

export default async function TournamentsPage({ searchParams }: PageProps<"/tournaments">) {
  const params = await searchParams;
  const tournaments = await listPublicTournaments();
  const asked = SEGMENTS.find((segment) => segment.value === params.status)?.value;
  const status: Segment =
    asked ??
    SEGMENTS.find((segment) => tournaments.some((t) => t.status === segment.value))?.value ??
    "upcoming";
  const shown = tournaments.filter((tournament) => tournament.status === status);

  return (
    <>
      <PageHeader title="Tournaments" />
      {/* group: the status chips' data-pending dims the list (design.md 11.5 "Filters") */}
      <div className="group page-container flex flex-col gap-5 pb-10">
        {tournaments.length === 0 ? (
          <EmptyState message="No tournaments yet. Fixtures and results will appear here." />
        ) : (
          <>
            <FilterChips
              name="status"
              label="Tournament status"
              value={status}
              options={SEGMENTS.map((segment) => ({
                value: segment.value,
                label: `${segment.label} (${tournaments.filter((t) => t.status === segment.value).length})`,
              }))}
            />
            <div className="transition-opacity duration-[120ms] group-has-data-pending:opacity-50">
              {shown.length === 0 ? (
                <EmptyState message={EMPTY[status]} />
              ) : (
                <ul className="flex flex-col gap-3" aria-label="Tournaments">
                  {shown.map((tournament) => (
                    <li key={tournament.id}>
                      <TournamentTile tournament={tournament} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
