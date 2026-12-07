import { ChevronRight, Trophy } from "lucide-react";
import Link from "next/link";

import type { TournamentStatus } from "@/lib/validations/tournament";

import { TournamentStatusBadge } from "./tournament-status-badge";

// One row of /admin/tournaments (step 3.3): logo, name, season and dates, team and fixture
// counts, status. The whole row opens the builder.

export type TournamentListItemData = {
  id: string;
  name: string;
  seasonYear: number;
  status: TournamentStatus;
  startDate: string | null;
  endDate: string | null;
  logoUrl: string | null;
  teamCount: number;
  fixtureCount: number;
};

const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** "20 Dec", "20 – 21 Dec" or "", from YYYY-MM-DD dates (calendar dates, no timezone). */
export function formatDateRange(start: string | null, end: string | null): string {
  const read = (value: string | null) => (value ? new Date(`${value}T00:00:00Z`) : null);
  const from = read(start);
  const to = read(end);
  if (from && to && start !== end) return `${DAY.format(from)} – ${DAY.format(to)}`;
  const one = from ?? to;
  return one ? DAY.format(one) : "";
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

export function TournamentListItem({ tournament }: { tournament: TournamentListItemData }) {
  const dates = formatDateRange(tournament.startDate, tournament.endDate);
  return (
    <Link
      href={`/admin/tournaments/${tournament.id}`}
      className="flex min-h-20 items-center gap-3 rounded-lg border border-border bg-surface p-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:gap-4 sm:p-4"
    >
      {tournament.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- public Storage URL, already sized
        <img
          src={tournament.logoUrl}
          alt=""
          width={48}
          height={48}
          className="size-12 shrink-0 rounded-md object-contain"
        />
      ) : (
        <span
          aria-hidden
          className="flex size-12 shrink-0 items-center justify-center rounded-md bg-navy-800 text-sky-400"
        >
          <Trophy className="size-6" strokeWidth={1.75} />
        </span>
      )}
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="min-w-0 font-display text-lg leading-6 font-bold break-words">
            {tournament.name}
          </span>
          <TournamentStatusBadge status={tournament.status} />
        </span>
        <span className="text-[13px] text-text-muted">
          {[String(tournament.seasonYear), dates].filter(Boolean).join(" · ")}
          {" · "}
          {plural(tournament.teamCount, "team")} · {plural(tournament.fixtureCount, "fixture")}
        </span>
      </span>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-text-subtle" strokeWidth={1.75} />
    </Link>
  );
}
