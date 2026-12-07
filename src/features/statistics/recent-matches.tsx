import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { kickoffDay, roundName } from "@/lib/utilities/match-format";

import { ResultPill } from "./form-guide";
import type { RecentMatch } from "./queries";
import { StatIcon } from "./stat-tile";
import { contributionItems, RESULT_NAMES, shootoutNote } from "./stats-format";

// Recent matches (prd.md P4; design.md 11.1): newest first; each row opens the match page.
// Result pill (normal time), "v" + opponent, the score from the player's team's side, tournament ·
// round · date, a shootout note, and what he did as small chips.

export function RecentMatches({ matches }: { matches: readonly RecentMatch[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {matches.map((m) => {
        const { match, opponent } = m;
        const when = match.kickoffAt ?? match.finishedAt;
        const pens = shootoutNote(m.ownPens, m.otherPens);
        const items = contributionItems(m.contribution);
        return (
          <li key={match.id}>
            <Link
              href={`/matches/${match.id}`}
              aria-label={`${RESULT_NAMES[m.result]} ${m.goalsFor}–${m.goalsAgainst} against ${opponent?.name ?? "TBD"}${pens ? `, ${pens.toLowerCase()}` : ""}: ${items.map((i) => i.label).join(", ")}`}
              className="flex gap-3 rounded-lg border border-border bg-surface p-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ResultPill result={m.result} />
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="text-[13px] text-text-muted">v</span>
                  {opponent && (
                    <TeamBadge
                      name={opponent.name}
                      shortName={opponent.shortName}
                      logoUrl={opponent.logoUrl}
                      color={opponent.color}
                      size={20}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate font-semibold">
                    <span className="sm:hidden">{opponent?.shortName ?? "TBD"}</span>
                    <span className="hidden sm:inline">{opponent?.name ?? "TBD"}</span>
                  </span>
                  <span className="font-display text-lg leading-none font-bold tabular-nums">
                    {m.goalsFor}–{m.goalsAgainst}
                  </span>
                </span>
                <span className="truncate text-[13px] text-text-muted">
                  {[match.tournament.name, roundName(match), when ? kickoffDay(when) : null]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {pens && <span className="text-[13px] font-medium">{pens}</span>}
                <span className="flex flex-wrap gap-1.5">
                  {items.map((item) => (
                    <span
                      key={item.kind}
                      className="inline-flex items-center gap-1 rounded-full bg-surface-raised px-2 py-0.5 text-[12px] font-medium ring-1 ring-border"
                    >
                      <StatIcon kind={item.kind} className="size-3.5 text-text-muted" />
                      {item.label}
                    </span>
                  ))}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
