"use client";

import Link from "next/link";
import { useState } from "react";

import { StripePattern } from "@/components/brand/stripe-pattern";
import { TeamBadge } from "@/components/shared/team-badge";
import { cn } from "@/lib/utils";
import { kickoffDay, kickoffTime } from "@/lib/utilities/match-format";

import { LiveBadge } from "./live-badge";
import type { MatchCardData, MatchTeam } from "./public-queries";

// Scoreboard (design.md 10.5, 11.1; step 3.6): the match page hero. Big badges with a glow in the
// team colour, the score in display-xl (in --primary while live), the status (LIVE + minute, FT,
// kickoff day and time, Cancelled), the penalties line. When a live score changes the new score
// bumps in (design.md 11.1 "live score bump"; still for reduced motion).

function Team({ team, won, decided }: { team: MatchTeam | null; won: boolean; decided: boolean }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-2 text-center">
      {team ? (
        <>
          <span
            className="rounded-full"
            style={{ boxShadow: `0 0 32px 4px color-mix(in srgb, ${team.color} 45%, transparent)` }}
          >
            <TeamBadge
              name={team.name}
              shortName={team.shortName}
              logoUrl={team.logoUrl}
              color={team.color}
              size={64}
            />
          </span>
          <Link
            href={`/teams/${team.id}`}
            className={cn(
              "max-w-full font-display text-lg leading-6 break-words hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none sm:text-xl",
              decided && !won ? "font-semibold text-text-muted" : "font-bold",
            )}
          >
            {team.name}
          </Link>
        </>
      ) : (
        <>
          <span
            aria-hidden
            className="flex size-16 items-center justify-center rounded-full border border-dashed border-border font-display text-lg font-bold text-text-subtle"
          >
            ?
          </span>
          <span className="font-display text-lg font-bold text-text-subtle">TBD</span>
        </>
      )}
    </div>
  );
}

export function Scoreboard({ match }: { match: MatchCardData }) {
  const played = match.status === "live" || match.status === "finished";
  const scoreKey = `${match.homeScore}-${match.awayScore}`;
  const [firstScore] = useState(scoreKey);
  const decided = match.status === "finished" && match.winnerTeamId !== null;
  const pens = match.homePens !== null && match.awayPens !== null;
  const winner =
    match.winnerTeamId === match.home?.id
      ? match.home
      : match.winnerTeamId === match.away?.id
        ? match.away
        : null;

  return (
    <section
      aria-label="Score"
      className="relative overflow-hidden border-b border-border bg-surface"
    >
      <StripePattern />
      <div className="relative page-container flex flex-col items-center gap-4 py-6 sm:py-10">
        <div className="flex h-6 items-center">
          {match.status === "live" && <LiveBadge startedAt={match.startedAt} />}
          {match.status === "finished" && (
            <span className="text-[13px] font-bold tracking-[0.04em] text-text-muted">
              FULL TIME
            </span>
          )}
          {match.status === "cancelled" && (
            <span className="text-[13px] font-bold tracking-[0.04em] text-loss">CANCELLED</span>
          )}
          {match.status === "scheduled" && (
            <span className="text-[13px] font-semibold text-text-muted">
              {match.kickoffAt
                ? `${kickoffDay(match.kickoffAt)} · ${kickoffTime(match.kickoffAt)}`
                : "Kickoff to be confirmed"}
            </span>
          )}
        </div>
        <div className="flex w-full max-w-2xl items-start gap-2 sm:gap-6">
          <Team team={match.home} won={match.winnerTeamId === match.home?.id} decided={decided} />
          <p
            className={cn(
              "flex shrink-0 items-center pt-2 font-display text-[56px] leading-[56px] font-extrabold tabular-nums sm:text-[72px] sm:leading-[72px]",
              match.status === "live" && "text-primary",
              !played && "text-text-subtle",
              match.status === "cancelled" && "line-through",
            )}
          >
            {played ? (
              <span
                key={scoreKey}
                className={cn(
                  scoreKey !== firstScore &&
                    "animate-in duration-500 zoom-in-50 motion-reduce:animate-none",
                )}
              >
                {match.homeScore}
                <span className="px-1 text-text-subtle sm:px-2">–</span>
                {match.awayScore}
              </span>
            ) : (
              <span className="text-[40px] sm:text-[48px]">v</span>
            )}
          </p>
          <Team team={match.away} won={match.winnerTeamId === match.away?.id} decided={decided} />
        </div>
        {pens && (
          <p className="text-[15px] text-text-muted">
            Penalties {match.homePens} – {match.awayPens}
            {winner ? ` · ${winner.shortName} win` : ""}
          </p>
        )}
      </div>
    </section>
  );
}
