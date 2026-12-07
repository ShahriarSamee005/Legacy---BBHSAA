import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { Skeleton } from "@/components/ui/skeleton";
import type { MatchTeam } from "@/features/matches/public-queries";
import { cn } from "@/lib/utils";

import type { StandingsRow } from "./public-queries";

// StandingsTable (design.md 10.4; prd.md R6; step 4.3): one league group, in the database's order
// (v_standings `sort_order`; tiebreakers incl. head-to-head are applied there). Columns
// # · Team · P · W · D · L · GD · Pts, with GF and GA from `sm`. The rank and team columns stick
// while the numbers scroll sideways. Teams still level after every tiebreaker share the rank.

const NUM = "w-9 px-1 text-center tabular-nums";

function goalDiff(value: number): string {
  return value > 0 ? `+${value}` : String(value);
}

export function StandingsTable({
  rows,
  teams,
  label,
}: {
  rows: StandingsRow[];
  /** The tournament's teams by id. */
  teams: Map<string, MatchTeam>;
  /** Accessible name, e.g. "Group A table". */
  label: string;
}) {
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-surface">
      <table className="w-full border-collapse text-[15px]" aria-label={label}>
        <thead>
          <tr className="border-b border-border text-[13px] font-medium text-text-muted">
            <th scope="col" className="sticky left-0 z-10 w-9 bg-surface px-1 py-2 text-center">
              <abbr title="Position" className="no-underline">
                #
              </abbr>
            </th>
            <th scope="col" className="sticky left-9 z-10 bg-surface py-2 pr-2 text-left">
              Team
            </th>
            {[
              ["P", "Played"],
              ["W", "Won"],
              ["D", "Drawn"],
              ["L", "Lost"],
            ].map(([short, long]) => (
              <th key={short} scope="col" className={NUM}>
                <abbr title={long} className="no-underline">
                  {short}
                </abbr>
              </th>
            ))}
            <th scope="col" className={cn(NUM, "hidden sm:table-cell")}>
              <abbr title="Goals for" className="no-underline">
                GF
              </abbr>
            </th>
            <th scope="col" className={cn(NUM, "hidden sm:table-cell")}>
              <abbr title="Goals against" className="no-underline">
                GA
              </abbr>
            </th>
            <th scope="col" className={cn(NUM, "w-10")}>
              <abbr title="Goal difference" className="no-underline">
                GD
              </abbr>
            </th>
            <th scope="col" className={cn(NUM, "w-10 pr-3 text-text")}>
              <abbr title="Points" className="no-underline">
                Pts
              </abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const team = teams.get(row.teamId);
            return (
              <tr key={row.teamId} className="border-b border-border last:border-b-0">
                <td className="sticky left-0 z-10 w-9 bg-surface px-1 text-center font-display text-base font-bold tabular-nums">
                  {row.rank}
                </td>
                <th
                  scope="row"
                  className="sticky left-9 z-10 bg-surface p-0 pr-2 text-left font-normal"
                >
                  <span className="flex min-h-12 items-center gap-2">
                    <TeamColorBar color={team?.color} height={24} />
                    {team ? (
                      <Link
                        href={`/teams/${team.id}`}
                        className="flex min-w-0 items-center gap-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <TeamBadge
                          name={team.name}
                          shortName={team.shortName}
                          logoUrl={team.logoUrl}
                          color={team.color}
                          size={20}
                        />
                        <span className="min-w-0 truncate font-semibold">
                          <span className="sm:hidden">{team.shortName}</span>
                          <span className="hidden sm:inline">{team.name}</span>
                        </span>
                      </Link>
                    ) : (
                      <span className="text-text-muted">Team</span>
                    )}
                  </span>
                </th>
                <td className={NUM}>{row.played}</td>
                <td className={NUM}>{row.won}</td>
                <td className={NUM}>{row.drawn}</td>
                <td className={NUM}>{row.lost}</td>
                <td className={cn(NUM, "hidden sm:table-cell")}>{row.goalsFor}</td>
                <td className={cn(NUM, "hidden sm:table-cell")}>{row.goalsAgainst}</td>
                <td className={cn(NUM, "w-10 text-text-muted")}>{goalDiff(row.goalDiff)}</td>
                <td className={cn(NUM, "w-10 pr-3 font-display text-lg font-bold")}>
                  {row.points}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Shown while a table loads: header + team rows. */
export function StandingsTableSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      aria-busy="true"
      className="flex flex-col divide-y divide-border rounded-lg border border-border"
    >
      <div className="flex justify-end gap-3 px-3 py-2">
        <Skeleton className="h-3 w-40" />
      </div>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-12 items-center gap-3 px-3">
          <Skeleton className="h-4 w-4" />
          <Skeleton className="size-5 rounded-full" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-24" />
        </div>
      ))}
    </div>
  );
}
