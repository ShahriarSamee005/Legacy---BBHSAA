import { ChevronRight, FileCheck, Shield } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { AdminTeamItem } from "@/features/administration/approval-item";
import { getAdminCounts, getAdminTeams } from "@/features/administration/queries";
import { getReviewableClaims } from "@/features/people/claim-queries";
import { ClaimReviewItem } from "@/features/people/claim-review-item";

// Admin home (design.md 11.4, appflow.md 12): count tiles, then the queue lists. Pending teams
// (2.3) and pending claims (2.6, every pending claim except the admin's own); open reports (5.1)
// and today's matches (3.x) come with their steps. People and Blocked emails stay in the admin
// tabs.
export default async function AdminHomePage() {
  const [counts, pendingTeams, pendingClaims] = await Promise.all([
    getAdminCounts(),
    getAdminTeams("pending"),
    getReviewableClaims(null),
  ]);
  const tiles = [
    {
      href: "/admin/teams?status=pending",
      label: "Pending teams",
      count: counts.pendingTeams,
      icon: Shield,
    },
    {
      href: "/admin#pending-claims",
      label: "Pending claims",
      count: pendingClaims.length,
      icon: FileCheck,
    },
  ];

  return (
    <>
      <PageHeader title="Admin" subtitle="Approvals waiting for you." />
      <div className="page-container flex flex-col gap-8 pb-12">
        <div className="grid gap-3 sm:grid-cols-2">
          {tiles.map(({ href, label, count, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="flex min-h-20 items-center gap-4 rounded-lg border border-border bg-surface p-4 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <Icon aria-hidden className="size-6 text-primary" strokeWidth={1.75} />
              <span className="flex flex-1 flex-col">
                <span className="font-display text-2xl leading-6 font-bold tabular-nums">
                  {count}
                </span>
                <span className="text-text-muted">{label}</span>
              </span>
              <ChevronRight aria-hidden className="size-5 text-text-subtle" strokeWidth={1.75} />
            </Link>
          ))}
        </div>

        <section aria-labelledby="pending-teams" className="flex flex-col gap-3">
          <h2 id="pending-teams" className="font-display text-xl font-bold">
            Pending teams
          </h2>
          {pendingTeams.length === 0 ? (
            <EmptyState
              message="No teams waiting for approval."
              action={{ label: "See all teams", href: "/admin/teams" }}
            />
          ) : (
            <ul className="flex flex-col gap-3">
              {pendingTeams.map((team) => (
                <li key={team.id}>
                  <AdminTeamItem team={team} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          id="pending-claims"
          aria-labelledby="pending-claims-heading"
          className="flex scroll-mt-20 flex-col gap-3"
        >
          <h2 id="pending-claims-heading" className="font-display text-xl font-bold">
            Pending claims
          </h2>
          {pendingClaims.length === 0 ? (
            <EmptyState message="No claims waiting for review." />
          ) : (
            <ul className="flex flex-col gap-3">
              {pendingClaims.map((claim) => (
                <li key={claim.id}>
                  <ClaimReviewItem claim={claim} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
