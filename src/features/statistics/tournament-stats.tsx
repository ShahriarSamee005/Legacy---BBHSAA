import { ChevronDown } from "lucide-react";
import Link from "next/link";

import type { TournamentStatLine } from "./queries";
import { StatGrid } from "./stat-grid";
import { tournamentSummary } from "./stats-format";

// Per-tournament stats (prd.md P3; design.md 11.1): one closed accordion row per tournament,
// newest season first. Native <details>, so it works without JavaScript and with a keyboard.

export function TournamentStats({ lines }: { lines: readonly TournamentStatLine[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {lines.map(({ tournament, totals }) => (
        <li key={tournament.id}>
          <details className="group rounded-lg border border-border bg-surface">
            <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 rounded-lg px-4 py-3 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-semibold break-words">
                  {tournament.name}
                  {/* "Alumni Cup 2026" already says its season */}
                  {!tournament.name.includes(String(tournament.seasonYear)) && (
                    <span className="font-normal text-text-muted"> {tournament.seasonYear}</span>
                  )}
                </span>
                <span className="text-[13px] text-text-muted">{tournamentSummary(totals)}</span>
              </span>
              <ChevronDown
                aria-hidden
                strokeWidth={1.75}
                className="size-5 shrink-0 text-text-muted transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none"
              />
            </summary>
            <div className="flex flex-col gap-3 border-t border-border px-4 py-3">
              <StatGrid totals={totals} variant="list" />
              <Link
                href={`/tournaments/${tournament.slug}`}
                className="self-start text-[15px] font-semibold text-primary hover:underline"
              >
                Tournament page
              </Link>
            </div>
          </details>
        </li>
      ))}
    </ul>
  );
}
