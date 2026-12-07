import { BallIcon } from "@/components/brand/icons/football-icons";
import { cn } from "@/lib/utils";
import { EVENT_LABELS, timelineOrder, type EventType } from "@/lib/validations/match";

import type { PublicEvent, PublicMatch } from "./public-queries";

// The public match timeline (design.md 10.5 EventTimeline; step 3.6): a centre line with the
// minute on it, home events on the left and away events on the right, each with its icon, the
// player and the assist. An own goal sits on the side of the team it counts for (so the
// timeline reads like the score), with the name of the player who put it in his own net. Latest minute first, like the console (timelineOrder). Full time sits
// at the top once the match is over and kick-off at the bottom. Named MatchTimeline because the
// console's editable list (event-timeline.tsx) already uses the name.

function EventIcon({ type }: { type: EventType }) {
  if (type === "yellow_card" || type === "red_card") {
    return (
      <span
        aria-hidden
        className={cn(
          "h-4 w-3 shrink-0 rounded-[2px]",
          type === "yellow_card" ? "bg-yellow-card" : "bg-red-card",
        )}
      />
    );
  }
  return (
    <BallIcon
      aria-hidden
      className={cn("size-4 shrink-0", type === "own_goal" ? "text-loss" : "text-primary")}
    />
  );
}

function Marker({ label }: { label: string }) {
  return (
    <li className="relative flex justify-center py-2">
      <span className="relative rounded-full border border-border bg-surface px-3 py-0.5 text-[12px] font-bold tracking-[0.04em] text-text-muted">
        {label}
      </span>
    </li>
  );
}

export function MatchTimeline({ match }: { match: PublicMatch }) {
  const names = new Map(
    [...match.lineups.home, ...match.lineups.away].map((line) => [line.personId, line.fullName]),
  );
  const nameOf = (personId: string | null) => (personId ? (names.get(personId) ?? "Player") : null);
  const events = timelineOrder(match.events);
  const started = match.status === "live" || match.status === "finished";

  if (!started) {
    return (
      <p className="py-6 text-center text-[15px] text-text-muted">
        {match.status === "cancelled"
          ? "This match was cancelled."
          : "Goals and cards show here once the match kicks off."}
      </p>
    );
  }

  const row = (event: PublicEvent) => {
    const byHome = event.teamId === match.home?.id;
    const home = event.type === "own_goal" ? !byHome : byHome;
    const assist = nameOf(event.assistPersonId);
    const text = (
      <span className={cn("flex min-w-0 flex-col", home ? "items-end text-right" : "items-start")}>
        <span className="max-w-full truncate text-[15px] font-semibold">
          {nameOf(event.personId)}
        </span>
        <span className="max-w-full text-[13px] break-words text-text-muted">
          {EVENT_LABELS[event.type]}
          {assist ? ` · assist ${assist}` : ""}
        </span>
      </span>
    );
    return (
      <li
        key={event.id}
        className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5"
      >
        <span className="flex min-w-0 items-center justify-end gap-2">
          {home && (
            <>
              {text}
              <EventIcon type={event.type} />
            </>
          )}
        </span>
        <span className="relative z-10 flex h-7 min-w-10 items-center justify-center rounded-full border border-border bg-background px-2 font-display text-[15px] font-bold tabular-nums">
          {event.minute !== null ? `${event.minute}'` : "–"}
        </span>
        <span className="flex min-w-0 items-center gap-2">
          {!home && (
            <>
              <EventIcon type={event.type} />
              {text}
            </>
          )}
        </span>
      </li>
    );
  };

  return (
    <div className="relative">
      <span aria-hidden className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-border" />
      <ol className="relative flex flex-col" aria-label="Match events, latest first">
        {match.status === "finished" && <Marker label="FULL TIME" />}
        {events.map(row)}
        {events.length === 0 && (
          <li className="relative flex justify-center py-4">
            <span className="relative bg-background px-3 text-[15px] text-text-muted">
              No goals or cards yet.
            </span>
          </li>
        )}
        <Marker label="KICK-OFF" />
      </ol>
    </div>
  );
}
