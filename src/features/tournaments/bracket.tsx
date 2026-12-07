import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { Skeleton } from "@/components/ui/skeleton";
import type { MatchCardData, MatchTeam } from "@/features/matches/public-queries";
import {
  layoutBracket,
  winnerOf,
  type BracketGeometry,
  type BracketSide,
} from "@/lib/utilities/bracket";
import { kickoffDay, kickoffTime } from "@/lib/utilities/match-format";
import { cn } from "@/lib/utils";

// Bracket (design.md 10.4; prd.md R7; step 4.3): one knockout stage, custom SVG + CSS. Rounds are
// columns; each match sits next to the match its winner goes to (lib/utilities/bracket.ts). Links
// are drawn in --border, and in --primary once the feeding match has a winner (the winner path).
// An empty slot names the match that fills it ("Winner of Semi-final 1"). Each box links to its
// match page. On phones the bracket scrolls sideways inside its own box, never the page. Screen
// readers get the rounds as headed lists; the drawing is hidden from them.

export type BracketMatch = MatchCardData & {
  nextMatchId: string | null;
  nextMatchSide: BracketSide | null;
};

const HEADER = 20;
const ROW = 30;
const GEOMETRY: BracketGeometry = {
  boxWidth: 188,
  boxHeight: HEADER + ROW * 2,
  columnGap: 32,
  rowGap: 16,
  sideY: { home: HEADER + ROW / 2, away: HEADER + ROW + ROW / 2 },
};
const TITLE = 28;

function statusText(match: MatchCardData): string {
  if (match.status === "finished") {
    return match.homePens !== null && match.awayPens !== null ? "FT · penalties" : "FT";
  }
  if (match.status === "cancelled") return "Cancelled";
  if (!match.kickoffAt) return "Date to be confirmed";
  return `${kickoffDay(match.kickoffAt)} · ${kickoffTime(match.kickoffAt)}`;
}

function Slot({
  team,
  placeholder,
  score,
  pens,
  state,
}: {
  team: MatchTeam | null;
  placeholder: string;
  score: number | null;
  pens: number | null;
  state: "won" | "lost" | "open";
}) {
  return (
    <span className="flex items-center gap-2 pr-2" style={{ height: ROW }}>
      <TeamColorBar color={team?.color} height={20} className="rounded-none" />
      {team ? (
        <>
          {/* decorative here: the full name is written beside it, and the link's name is its
              content (step 5.5) */}
          <span aria-hidden className="contents">
            <TeamBadge
              name={team.name}
              shortName={team.shortName}
              logoUrl={team.logoUrl}
              color={team.color}
              size={20}
            />
          </span>
          <span
            className={cn(
              "min-w-0 flex-1 truncate text-[13px]",
              state === "won" ? "font-bold" : "font-medium",
              state === "lost" && "text-text-muted",
            )}
          >
            {team.name}
          </span>
        </>
      ) : (
        <span className="min-w-0 flex-1 truncate text-[13px] text-text-subtle">{placeholder}</span>
      )}
      {score !== null && (
        <span
          className={cn(
            "shrink-0 font-display text-base leading-none font-bold tabular-nums",
            state === "lost" && "text-text-muted",
          )}
        >
          {score}
          {pens !== null && (
            <span className="ml-0.5 text-[11px] font-medium text-text-muted">({pens})</span>
          )}
        </span>
      )}
    </span>
  );
}

function MatchBox({
  match,
  feeders,
}: {
  match: BracketMatch;
  feeders: Record<BracketSide, BracketMatch | null>;
}) {
  const played = match.status === "live" || match.status === "finished";
  const decided = match.status === "finished" && match.winnerTeamId !== null;
  const state = (team: MatchTeam | null) =>
    !decided || !team ? "open" : team.id === match.winnerTeamId ? "won" : "lost";
  return (
    <Link
      href={`/matches/${match.id}`}
      className={cn(
        "flex size-full flex-col overflow-hidden rounded-md border bg-surface hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        match.status === "live" ? "border-live/40" : "border-border",
        match.status === "cancelled" && "opacity-60",
      )}
    >
      <span
        className="flex items-center gap-1 border-b border-border px-2 text-[11px] font-semibold tracking-[0.04em] text-text-muted"
        style={{ height: HEADER }}
      >
        {match.status === "live" ? (
          <span className="flex items-center gap-1 text-live">
            <span
              aria-hidden
              className="size-1.5 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
            />
            LIVE
          </span>
        ) : (
          <span className="truncate">{statusText(match)}</span>
        )}
      </span>
      <Slot
        team={match.home}
        placeholder={winnerOf(feeders.home)}
        score={played ? match.homeScore : null}
        pens={match.homePens}
        state={state(match.home)}
      />
      <Slot
        team={match.away}
        placeholder={winnerOf(feeders.away)}
        score={played ? match.awayScore : null}
        pens={match.awayPens}
        state={state(match.away)}
      />
    </Link>
  );
}

export function Bracket({ matches, label }: { matches: BracketMatch[]; label: string }) {
  const layout = layoutBracket(matches, GEOMETRY);
  if (layout.columns.length === 0) return null;
  const links = [...layout.links].sort((a, b) => Number(a.won) - Number(b.won));
  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-2" role="region" aria-label={label} tabIndex={0}>
      <div className="relative" style={{ width: layout.width, height: layout.height + TITLE }}>
        <svg
          aria-hidden
          className="absolute left-0 overflow-visible"
          style={{ top: TITLE }}
          width={layout.width}
          height={layout.height}
          fill="none"
        >
          {links.map((link) => {
            const middle = link.x1 + GEOMETRY.columnGap / 2;
            return (
              <path
                key={`${link.fromId}-${link.toId}`}
                d={`M ${link.x1} ${link.y1} H ${middle} V ${link.y2} H ${link.x2}`}
                className={link.won ? "stroke-primary" : "stroke-border"}
                strokeWidth={link.won ? 2 : 1.5}
              />
            );
          })}
        </svg>
        {layout.columns.map((column, index) => (
          <section key={index} aria-label={column.title}>
            <h3
              className="absolute top-0 truncate text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase"
              style={{
                left: index * (GEOMETRY.boxWidth + GEOMETRY.columnGap),
                width: GEOMETRY.boxWidth,
              }}
            >
              {column.title}
            </h3>
            <ol>
              {column.matches.map((placed) => (
                <li
                  key={placed.match.id}
                  className="absolute"
                  style={{
                    left: placed.x,
                    top: placed.y + TITLE,
                    width: GEOMETRY.boxWidth,
                    height: GEOMETRY.boxHeight,
                  }}
                >
                  <MatchBox match={placed.match} feeders={placed.feeders} />
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Shown while a bracket loads: two rounds of boxes. */
export function BracketSkeleton() {
  return (
    <div role="status" aria-label="Loading" aria-busy="true" className="flex gap-8 overflow-hidden">
      {[2, 1].map((count, column) => (
        <div key={column} className="flex w-[188px] shrink-0 flex-col justify-around gap-4">
          <Skeleton className="h-4 w-24" />
          {Array.from({ length: count }, (_, i) => (
            <Skeleton key={i} className="h-20 w-full rounded-md" />
          ))}
        </div>
      ))}
    </div>
  );
}
