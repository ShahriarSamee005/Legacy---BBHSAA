import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { AdminTeamItem } from "@/features/administration/approval-item";
import { ADMIN_TEAMS_LIMIT, getAdminTeams } from "@/features/administration/queries";
import { AdminCreateTeamSheet } from "@/features/teams/admin-create-team-sheet";
import { cn } from "@/lib/utils";
import { TEAM_STATUSES, type TeamStatusValue } from "@/lib/validations/team";

// /admin/teams (appflow.md 1, 4b; design.md 11.4): every team incl. pending, with a status
// filter, Approve / Reject on pending rows, and Create team for an owner.

const FILTERS: { status: TeamStatusValue | null; label: string }[] = [
  { status: null, label: "All" },
  { status: "pending", label: "Pending" },
  { status: "active", label: "Active" },
  { status: "rejected", label: "Rejected" },
  { status: "archived", label: "Archived" },
];

const EMPTY_MESSAGE: Record<TeamStatusValue | "all", string> = {
  all: "No teams yet. Create one for an owner, or wait for someone to register theirs.",
  pending: "No teams waiting for approval.",
  active: "No active teams yet.",
  rejected: "No rejected teams.",
  archived: "No archived teams.",
};

function parseStatus(value: string | string[] | undefined): TeamStatusValue | null {
  return typeof value === "string" && (TEAM_STATUSES as readonly string[]).includes(value)
    ? (value as TeamStatusValue)
    : null;
}

export default async function AdminTeamsPage({ searchParams }: PageProps<"/admin/teams">) {
  const { status: rawStatus } = await searchParams;
  const status = parseStatus(rawStatus);
  const teams = await getAdminTeams(status ?? undefined);

  return (
    <>
      <PageHeader title="Teams" subtitle="Every team, including pending and rejected ones." />
      <div className="page-container flex flex-col gap-5 pb-12">
        <AdminCreateTeamSheet />

        <nav aria-label="Filter by status">
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((filter) => {
              const current = filter.status === status;
              return (
                <li key={filter.label}>
                  <Link
                    href={filter.status ? `/admin/teams?status=${filter.status}` : "/admin/teams"}
                    aria-current={current ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-11 items-center rounded-full border px-4 text-[15px] font-medium whitespace-nowrap focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      current
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-text-muted hover:text-text",
                    )}
                  >
                    {filter.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {teams.length === 0 ? (
          <EmptyState message={EMPTY_MESSAGE[status ?? "all"]} />
        ) : (
          <>
            <ul className="flex flex-col gap-3">
              {teams.map((team) => (
                <li key={team.id}>
                  <AdminTeamItem team={team} />
                </li>
              ))}
            </ul>
            {teams.length === ADMIN_TEAMS_LIMIT && (
              <p className="text-[13px] text-text-muted">
                Showing the first {ADMIN_TEAMS_LIMIT}. Filter by status to narrow the list.
              </p>
            )}
          </>
        )}
      </div>
    </>
  );
}
