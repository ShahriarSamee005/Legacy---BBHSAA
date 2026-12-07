"use client";

import { ArrowLeft, Minus, Plus, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

import { TeamBadge } from "@/components/shared/team-badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { clockOffsetKey, formatMinute, matchMinute } from "@/lib/utilities/match-clock";

import type { ConsoleMatch, ConsoleTeam } from "./queries";
import { ConsoleSaveStatus, OfflineBar } from "./save-status";

// Console header (design.md 11.4): back to the fixtures, a compact scoreboard, the match clock,
// the save status (design.md 10.6, step 3.5).
// The clock (design.md 10.7 MatchClock) shows the minute since kickoff; tapping it opens −1 / +1 /
// reset. The adjustment stays on this device (decided 2026-12-07): it only pre-fills event minutes,
// which are always editable.

const CLOCK_EVENT = "legacy:clock-offset";

/** This device's clock adjustment for the match, in whole minutes (localStorage). */
export function useClockOffset(matchId: string): [number, (next: number) => void] {
  const storageKey = clockOffsetKey(matchId);
  const offset = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("storage", onChange);
      window.addEventListener(CLOCK_EVENT, onChange);
      return () => {
        window.removeEventListener("storage", onChange);
        window.removeEventListener(CLOCK_EVENT, onChange);
      };
    },
    () => Number(window.localStorage.getItem(storageKey)) || 0,
    () => 0,
  );
  const setOffset = (next: number) => {
    if (next === 0) window.localStorage.removeItem(storageKey);
    else window.localStorage.setItem(storageKey, String(next));
    window.dispatchEvent(new Event(CLOCK_EVENT));
  };
  return [offset, setOffset];
}

const TICK_MS = 5_000;

/** The current time, updated every few seconds; null while rendering on the server. */
export function useNow(): number | null {
  const tick = useSyncExternalStore(
    (onChange) => {
      const timer = window.setInterval(onChange, TICK_MS);
      return () => window.clearInterval(timer);
    },
    () => Math.floor(Date.now() / TICK_MS),
    () => null,
  );
  return tick === null ? null : tick * TICK_MS;
}

const KICKOFF = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Dhaka",
});

function Side({ team, align }: { team: ConsoleTeam | null; align: "start" | "end" }) {
  return (
    <span
      className={cn(
        "flex min-w-0 flex-1 items-center gap-2",
        align === "end" && "flex-row-reverse text-right",
      )}
    >
      {team ? (
        <>
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={28}
          />
          <span className="truncate font-display text-lg font-bold" title={team.name}>
            <span className="sm:hidden">{team.shortName}</span>
            <span className="hidden sm:inline">{team.name}</span>
          </span>
        </>
      ) : (
        <span className="font-display text-lg font-bold text-text-subtle">TBD</span>
      )}
    </span>
  );
}

type ConsoleHeaderProps = {
  match: ConsoleMatch;
  offset: number;
  onOffsetChange: (next: number) => void;
  backHref: string;
  /** Shows the offline bar on top, so it stays in view while scrolling (design.md 11.5). */
  offline?: boolean;
};

export function ConsoleHeader({
  match,
  offset,
  onOffsetChange,
  backHref,
  offline = false,
}: ConsoleHeaderProps) {
  const played = match.status === "live" || match.status === "finished";
  const context = [match.tournament.name, match.roundLabel ?? match.groupName ?? match.stage.name]
    .filter(Boolean)
    .join(" · ");

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <OfflineBar visible={offline} />
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-2 py-2 sm:px-4">
        <div className="flex items-center gap-1">
          <Button asChild variant="ghost" size="icon" aria-label="Back to the fixtures">
            <Link href={backHref}>
              <ArrowLeft aria-hidden />
            </Link>
          </Button>
          <p className="min-w-0 flex-1 truncate text-[13px] text-text-muted">{context}</p>
          <ConsoleSaveStatus matchId={match.id} />
          <StatusArea match={match} offset={offset} onOffsetChange={onOffsetChange} />
        </div>
        <div className="flex items-center gap-3 px-2" aria-label="Score">
          <Side team={match.home} align="start" />
          <span
            className={cn(
              "shrink-0 font-display text-3xl leading-none font-bold tabular-nums",
              match.status === "live" && "text-primary",
              !played && "text-text-subtle",
            )}
          >
            {played ? `${match.homeScore} – ${match.awayScore}` : "v"}
          </span>
          <Side team={match.away} align="end" />
        </div>
        {match.homePens !== null && match.awayPens !== null && (
          <p className="text-center text-[13px] text-text-muted">
            Penalties {match.homePens} – {match.awayPens}
          </p>
        )}
      </div>
    </header>
  );
}

function StatusArea({
  match,
  offset,
  onOffsetChange,
}: {
  match: ConsoleMatch;
  offset: number;
  onOffsetChange: (next: number) => void;
}) {
  if (match.status === "live") {
    return (
      <MatchClock startedAt={match.startedAt} offset={offset} onOffsetChange={onOffsetChange} />
    );
  }
  const text =
    match.status === "finished"
      ? "FT"
      : match.status === "cancelled"
        ? "Cancelled"
        : match.kickoffAt
          ? KICKOFF.format(new Date(match.kickoffAt))
          : "Scheduled";
  return <span className="shrink-0 px-2 text-[13px] font-semibold text-text-muted">{text}</span>;
}

export function MatchClock({
  startedAt,
  offset,
  onOffsetChange,
}: {
  startedAt: string | null;
  offset: number;
  onOffsetChange: (next: number) => void;
}) {
  const now = useNow();
  const [open, setOpen] = useState(false);
  const minute = now === null ? null : matchMinute(startedAt, now, offset);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-expanded={open}
        aria-label={`Match clock ${formatMinute(minute)}. Adjust`}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-11 items-center gap-2 rounded-full border border-live/40 bg-live/10 px-3 font-display text-lg font-bold text-live tabular-nums focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <span
          aria-hidden
          className="size-2 rounded-full bg-live motion-safe:animate-[pulse_1.6s_ease-in-out_infinite]"
        />
        {formatMinute(minute)}
      </button>
      {open && (
        <div
          role="group"
          aria-label="Adjust the clock"
          className="absolute top-full right-0 z-40 mt-2 flex w-64 flex-col gap-3 rounded-lg border border-border bg-surface-raised p-3 shadow-lg"
        >
          <p className="text-[13px] text-text-muted">
            Moves this phone&apos;s clock only. Adjusted by {offset > 0 ? `+${offset}` : offset}{" "}
            min.
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label="One minute back"
              onClick={() => onOffsetChange(offset - 1)}
            >
              <Minus aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon-lg"
              aria-label="One minute on"
              onClick={() => onOffsetChange(offset + 1)}
            >
              <Plus aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={offset === 0}
              onClick={() => onOffsetChange(0)}
            >
              <RotateCcw aria-hidden />
              Reset
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
