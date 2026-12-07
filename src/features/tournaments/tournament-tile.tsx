import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";

import type { PublicTournamentSummary } from "./public-queries";
import { formatDateRange } from "./tournament-list-item";
import { TournamentStatusBadge } from "./tournament-status-badge";

// A tournament on /tournaments (design.md 11.1; step 3.6): logo (or a trophy tile), name,
// season, dates, team count and status; the whole tile opens the tournament page.

export function TournamentLogo({ logoUrl, size = 48 }: { logoUrl: string | null; size?: number }) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- public Storage URL, already sized
      <img
        src={logoUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-md object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-md bg-navy-800 text-sky-400"
      style={{ width: size, height: size }}
    >
      <Trophy className="size-1/2" strokeWidth={1.75} />
    </span>
  );
}

export function TournamentTile({ tournament }: { tournament: PublicTournamentSummary }) {
  const dates = formatDateRange(tournament.startDate, tournament.endDate);
  return (
    <Link
      href={`/tournaments/${tournament.slug}`}
      className="flex min-h-20 items-center gap-3 rounded-lg border border-border bg-surface p-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:gap-4 sm:p-4"
    >
      <TournamentLogo logoUrl={tournament.logoUrl} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-display text-lg leading-6 font-bold break-words">
            {tournament.name}
          </span>
          <TournamentStatusBadge status={tournament.status} />
        </span>
        <span className="text-[13px] text-text-muted">
          {[String(tournament.seasonYear), dates].filter(Boolean).join(" · ")} ·{" "}
          {tournament.teamCount} {tournament.teamCount === 1 ? "team" : "teams"}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-subtle" strokeWidth={1.75} />
    </Link>
  );
}
