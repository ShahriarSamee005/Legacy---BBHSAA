import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { FilterChips } from "@/components/shared/filter-chips";
import { CreateTournamentSheet } from "@/features/tournaments/create-tournament-sheet";
import { ADMIN_TOURNAMENTS_LIMIT, getAdminTournaments } from "@/features/tournaments/queries";
import { TournamentListItem } from "@/features/tournaments/tournament-list-item";
import { TOURNAMENT_STATUSES, type TournamentStatus } from "@/lib/validations/tournament";

// /admin/tournaments (appflow.md 1, 7; design.md 11.4; step 3.3): every tournament incl. drafts,
// with a status filter, and Create tournament. A row opens the builder.

const FILTERS: { status: TournamentStatus | null; label: string }[] = [
  { status: null, label: "All" },
  { status: "draft", label: "Drafts" },
  { status: "upcoming", label: "Upcoming" },
  { status: "live", label: "Live" },
  { status: "completed", label: "Completed" },
];

const EMPTY_MESSAGE: Record<TournamentStatus | "all", string> = {
  all: "No tournaments yet. Create the first one.",
  draft: "No drafts.",
  upcoming: "No upcoming tournaments.",
  live: "No tournament is live right now.",
  completed: "No completed tournaments yet.",
};

function parseStatus(value: string | string[] | undefined): TournamentStatus | null {
  return typeof value === "string" && (TOURNAMENT_STATUSES as readonly string[]).includes(value)
    ? (value as TournamentStatus)
    : null;
}

export default async function AdminTournamentsPage({
  searchParams,
}: PageProps<"/admin/tournaments">) {
  const status = parseStatus((await searchParams).status);
  const tournaments = await getAdminTournaments(status ?? undefined);

  return (
    <>
      <PageHeader title="Tournaments" subtitle="Drafts are only visible to admins." />
      {/* group: the status filter's data-pending dims the list (design.md 11.5 "Filters") */}
      <div className="group page-container flex flex-col gap-5 pb-12">
        <div>
          <CreateTournamentSheet />
        </div>

        <FilterChips
          name="status"
          label="Filter by status"
          value={status}
          options={FILTERS.map((filter) => ({ value: filter.status, label: filter.label }))}
        />

        <div className="flex flex-col gap-3 transition-opacity duration-[120ms] group-has-data-pending:opacity-50">
          {tournaments.length === 0 ? (
            <EmptyState message={EMPTY_MESSAGE[status ?? "all"]} />
          ) : (
            <>
              <ul className="flex flex-col gap-3">
                {tournaments.map((tournament) => (
                  <li key={tournament.id}>
                    <TournamentListItem tournament={tournament} />
                  </li>
                ))}
              </ul>
              {tournaments.length === ADMIN_TOURNAMENTS_LIMIT && (
                <p className="text-[13px] text-text-muted">
                  Showing the first {ADMIN_TOURNAMENTS_LIMIT}. Filter by status to narrow the list.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
