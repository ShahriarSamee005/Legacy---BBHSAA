import Link from "next/link";

import { TeamBadge } from "@/components/shared/team-badge";
import { TeamColorBar } from "@/components/shared/team-color-bar";
import { cn } from "@/lib/utils";
import { kickoffTime } from "@/lib/utilities/match-format";

import { LiveMinute } from "./live-badge";
import type { MatchCardData, MatchTeam } from "./public-queries";

// MatchCard (design.md 10.5; step 3.6): one row per fixture or result, linking to the match page.
// time or status · colour bar + badge + name · score · name + badge + colour bar. Scheduled shows
// the kickoff time (Bangladesh), live the LIVE dot and minute with the score in --primary,
// finished FT with the winner bold, cancelled is struck through. Short names on phones, full
// names from `sm`. `context` adds a small line under the row (round, tournament).

function Side({
  team,
  align,
  strong,
  muted,
}: {
  team: MatchTeam | null;
  align: "start" | "end";
  strong: boolean;
  muted: boolean;
}) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-1.5 self-stretch py-3 sm:gap-2",
        align === "end" && "flex-row-reverse text-right",
      )}
    >
      <TeamColorBar color={team?.color} />
      {team ? (
        <>
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={20}
          />
          <span
            className={cn(
              "min-w-0 truncate text-[15px]",
              strong ? "font-bold" : "font-medium",
              muted && "text-text-muted",
            )}
          >
            <span className="sm:hidden">{team.shortName}</span>
            <span className="hidden sm:inline">{team.name}</span>
          </span>
        </>
      ) : (
        <span className="text-[15px] font-medium text-text-subtle">TBD</span>
      )}
    </span>
  );
}

function Status({ match }: { match: MatchCardData }) {
  if (match.status === "live") {
    return (
      <span className="flex flex-col items-center gap-0.5 text-live">
        <span className="flex items-center gap-1 text-[11px] font-bold tracking-[0.04em]">
          <span
            aria-hidden
            className="size-1.5 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
          />
          LIVE
        </span>
        <span className="text-[13px] font-semibold">
          <LiveMinute startedAt={match.startedAt} />
        </span>
      </span>
    );
  }
  const text =
    match.status === "finished"
      ? "FT"
      : match.status === "cancelled"
        ? "Off"
        : kickoffTime(match.kickoffAt);
  return (
    <span
      className={cn(
        "text-[13px] font-semibold tabular-nums",
        match.status === "scheduled" ? "text-text" : "text-text-muted",
      )}
    >
      {text}
    </span>
  );
}

/** "Hawks 2 – 1 Owls, full time" for the link's accessible name. */
export function describeMatch(match: MatchCardData): string {
  const home = match.home?.name ?? "TBD";
  const away = match.away?.name ?? "TBD";
  if (match.status === "scheduled") {
    return `${home} v ${away}, ${match.kickoffAt ? `kickoff ${kickoffTime(match.kickoffAt)}` : "kickoff to be confirmed"}`;
  }
  if (match.status === "cancelled") return `${home} v ${away}, cancelled`;
  const pens =
    match.homePens !== null && match.awayPens !== null
      ? `, ${match.homePens} – ${match.awayPens} on penalties`
      : "";
  return `${home} ${match.homeScore} – ${match.awayScore} ${away}${pens}, ${match.status === "live" ? "live" : "full time"}`;
}

export function MatchCard({ match, context }: { match: MatchCardData; context?: string }) {
  const played = match.status === "live" || match.status === "finished";
  const finished = match.status === "finished";
  const cancelled = match.status === "cancelled";
  const decided = finished && match.winnerTeamId !== null;
  const won = (team: MatchTeam | null) => decided && team?.id === match.winnerTeamId;

  return (
    <Link
      href={`/matches/${match.id}`}
      aria-label={describeMatch(match)}
      className={cn(
        "flex flex-col rounded-lg border bg-surface px-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
        match.status === "live" ? "border-live/40" : "border-border",
      )}
    >
      <span
        className={cn("flex min-h-16 items-center gap-1.5 sm:gap-2", cancelled && "line-through")}
      >
        <span className="flex w-11 shrink-0 justify-center">
          <Status match={match} />
        </span>
        <Side
          team={match.home}
          align="start"
          strong={won(match.home)}
          muted={decided && !won(match.home)}
        />
        <span className="flex w-14 shrink-0 flex-col items-center">
          <span
            className={cn(
              "font-display text-xl leading-none font-bold tabular-nums",
              match.status === "live" && "text-primary",
              !played && "text-text-subtle",
            )}
          >
            {played ? `${match.homeScore} – ${match.awayScore}` : "v"}
          </span>
          {match.homePens !== null && match.awayPens !== null && (
            <span className="mt-1 text-[11px] text-text-muted tabular-nums">
              ({match.homePens}–{match.awayPens} p)
            </span>
          )}
        </span>
        <Side
          team={match.away}
          align="end"
          strong={won(match.away)}
          muted={decided && !won(match.away)}
        />
      </span>
      {context && (
        <span className="-mt-1 truncate pb-2 pl-[50px] text-[13px] text-text-muted">{context}</span>
      )}
    </Link>
  );
}
