import { CalendarClock, ChevronRight, FileCheck, Flag, Shield } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { TeamBadge } from "@/components/shared/team-badge";
import { AdminTeamItem } from "@/features/administration/approval-item";
import {
  getAdminCounts,
  getAdminTeams,
  getTodaysMatches,
  type TodaysMatch,
} from "@/features/administration/queries";
import { getOpenReportCount } from "@/features/moderation/queries";
import { getReviewableClaims } from "@/features/people/claim-queries";
import { ClaimReviewItem } from "@/features/people/claim-review-item";

// Admin home (design.md 11.4, appflow.md 12): count tiles, then the queue lists. Pending teams
// (2.3), pending claims (2.6, every pending claim except the admin's own) and today's matches
// (3.4, each opening the match console); the Open reports tile (5.1: profiles with open reports)
// leads to /admin/reports. People and Blocked emails stay in the admin tabs.

const KICKOFF_TIME = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});

function TodaysMatchRow({ match }: { match: TodaysMatch }) {
  const played = match.status !== "scheduled";
  const team = (side: TodaysMatch["home"]) =>
    side ? (
      <span className="flex min-w-0 items-center gap-2">
        <TeamBadge
          name={side.name}
          shortName={side.shortName}
          logoUrl={side.logoUrl}
          color={side.color}
          size={20}
        />
        <span className="truncate">{side.shortName}</span>
      </span>
    ) : (
      <span className="text-text-subtle">TBD</span>
    );
  return (
    <Link
      href={`/admin/matches/${match.id}`}
      className="flex min-h-16 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <span
        className={
          match.status === "live"
            ? "w-14 shrink-0 text-[13px] font-bold text-live"
            : "w-14 shrink-0 text-[13px] font-semibold text-text-muted tabular-nums"
        }
      >
        {match.status === "live"
          ? "LIVE"
          : match.status === "finished"
            ? "FT"
            : match.kickoffAt
              ? KICKOFF_TIME.format(new Date(match.kickoffAt))
              : "–"}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          {team(match.home)}
          <span className="shrink-0 font-display font-bold text-text-muted tabular-nums">
            {played ? `${match.homeScore} – ${match.awayScore}` : "v"}
          </span>
          {team(match.away)}
        </span>
        <span className="truncate text-[13px] text-text-muted">
          {[match.tournamentName, match.roundLabel].filter(Boolean).join(" · ")}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-subtle" strokeWidth={1.75} />
    </Link>
  );
}

export default async function AdminHomePage() {
  const [counts, pendingTeams, pendingClaims, todaysMatches, openReports] = await Promise.all([
    getAdminCounts(),
    getAdminTeams("pending"),
    getReviewableClaims(null),
    getTodaysMatches(),
    getOpenReportCount(),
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
    {
      href: "/admin/reports",
      label: "Open reports",
      count: openReports,
      icon: Flag,
    },
    {
      href: "/admin#todays-matches",
      label: "Today's matches",
      count: todaysMatches.length,
      icon: CalendarClock,
    },
  ];

  return (
    <>
      <PageHeader title="Admin" subtitle="Approvals waiting for you." />
      <div className="page-container flex flex-col gap-8 pb-12">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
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

        <section
          id="todays-matches"
          aria-labelledby="todays-matches-heading"
          className="flex scroll-mt-20 flex-col gap-3"
        >
          <h2 id="todays-matches-heading" className="font-display text-xl font-bold">
            Today&apos;s matches
          </h2>
          {todaysMatches.length === 0 ? (
            <EmptyState
              message="No matches today."
              action={{ label: "Tournaments", href: "/admin/tournaments" }}
            />
          ) : (
            <ul className="flex flex-col gap-2">
              {todaysMatches.map((match) => (
                <li key={match.id}>
                  <TodaysMatchRow match={match} />
                </li>
              ))}
            </ul>
          )}
        </section>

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
