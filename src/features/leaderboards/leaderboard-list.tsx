import Link from "next/link";

import { PlayerAvatar } from "@/components/shared/player-avatar";
import { TeamBadge } from "@/components/shared/team-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PlayerCard, type PlayerCardProps } from "@/features/player-cards/player-card";
import { cn } from "@/lib/utils";

import type { LeaderboardEntry } from "./queries";

// LeaderboardList (design.md 10.4; prd.md R8; step 4.3): rank, avatar, name, team badge, value,
// in the view's order (equal values share the rank). With `podium`, the first three become larger
// tiles side by side from `lg`, each with the player's 120 px mini card when `miniCards` has one
// (step 4.4; design.md 8.9), else the large avatar. One list either way, so screen readers read
// it once.

export function LeaderboardList({
  entries,
  unit,
  podium = false,
  miniCards,
  label,
}: {
  entries: LeaderboardEntry[];
  /** What the value counts, e.g. "Goals" (read after each value). */
  unit: string;
  podium?: boolean;
  /** Static mini cards for the podium, by person id (step 4.4). */
  miniCards?: Record<string, Omit<PlayerCardProps, "width" | "variant">>;
  /** Accessible name of the list. */
  label: string;
}) {
  return (
    <ol aria-label={label} className={cn("grid grid-cols-1 gap-2", podium && "lg:grid-cols-3")}>
      {entries.map((entry, index) => {
        const top = podium && index < 3;
        return (
          <li key={entry.personId} className={cn(podium && index >= 3 && "lg:col-span-3")}>
            <Link
              href={`/players/${entry.personId}`}
              className={cn(
                "flex min-h-16 items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                top &&
                  "lg:h-full lg:flex-col lg:justify-center lg:gap-2 lg:px-4 lg:py-5 lg:text-center",
                top && index === 0 && "lg:border-primary/60",
              )}
            >
              <span
                className={cn(
                  "w-7 shrink-0 text-center font-display text-xl font-bold tabular-nums",
                  index === 0 ? "text-primary" : "text-text-muted",
                  top && "lg:w-auto lg:text-2xl",
                )}
              >
                <span className="sr-only">Rank </span>
                {entry.rank}
              </span>
              <PlayerAvatar
                name={entry.fullName}
                photoUrl={entry.photoUrl}
                size={40}
                className={cn(top && "lg:hidden")}
              />
              {top &&
                (miniCards?.[entry.personId] ? (
                  <span className="hidden lg:block">
                    <PlayerCard {...miniCards[entry.personId]} width={120} />
                  </span>
                ) : (
                  <PlayerAvatar
                    name={entry.fullName}
                    photoUrl={entry.photoUrl}
                    size={56}
                    className="hidden lg:inline-flex"
                  />
                ))}
              <span
                className={cn(
                  "flex min-w-0 flex-1 flex-col gap-0.5",
                  top && "lg:w-full lg:flex-none lg:items-center",
                )}
              >
                <span className="truncate text-[15px] font-semibold lg:max-w-full">
                  {entry.fullName}
                </span>
                {entry.team && (
                  <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-text-muted">
                    <TeamBadge
                      name={entry.team.name}
                      shortName={entry.team.shortName}
                      logoUrl={entry.team.logoUrl}
                      color={entry.team.color}
                      size={20}
                    />
                    <span className="truncate">{entry.team.name}</span>
                  </span>
                )}
              </span>
              <span className={cn("flex shrink-0 flex-col items-end", top && "lg:items-center")}>
                <span className="font-display text-2xl leading-none font-bold tabular-nums">
                  {entry.value}
                </span>
                <span className="text-[11px] font-medium tracking-[0.04em] text-text-muted uppercase">
                  {unit}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

/** Shown while a leaderboard loads. */
export function LeaderboardSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" aria-busy="true" className="flex flex-col gap-2">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex min-h-16 items-center gap-3 rounded-lg border border-border px-3"
        >
          <Skeleton className="h-5 w-5" />
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-6 w-8" />
        </div>
      ))}
    </div>
  );
}
