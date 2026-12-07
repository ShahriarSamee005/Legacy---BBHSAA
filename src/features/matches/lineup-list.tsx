import Link from "next/link";

import { BallIcon } from "@/components/brand/icons/football-icons";
import { PositionChip } from "@/components/shared/position-chip";
import { TeamBadge } from "@/components/shared/team-badge";
import { cn } from "@/lib/utils";
import type { EventType } from "@/lib/validations/match";

import type { MatchTeam, PublicEvent, PublicLineupLine, PublicMatch } from "./public-queries";

// LineupList (design.md 10.5; step 3.6): each team's sheet, starters then a "Subs" divider; per
// player the jersey number, name (to the profile), the position for this match and icons for
// their goals, own goals and cards. Two columns from `sm`; on a phone the teams stack, so names
// stay readable at 360 px. A sub who didn't come on (full time) is dimmed.

function EventIcons({ events }: { events: PublicEvent[] }) {
  if (events.length === 0) return null;
  const order: EventType[] = ["goal", "own_goal", "yellow_card", "red_card"];
  const sorted = [...events].sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
  return (
    <span className="flex shrink-0 items-center gap-0.5">
      {sorted.map((event) =>
        event.type === "goal" || event.type === "own_goal" ? (
          <BallIcon
            key={event.id}
            role="img"
            aria-hidden={false}
            aria-label={event.type === "goal" ? "Goal" : "Own goal"}
            className={cn("size-4", event.type === "own_goal" ? "text-loss" : "text-primary")}
          />
        ) : (
          <span
            key={event.id}
            role="img"
            aria-label={event.type === "yellow_card" ? "Yellow card" : "Red card"}
            className={cn(
              "h-4 w-3 rounded-[2px]",
              event.type === "yellow_card" ? "bg-yellow-card" : "bg-red-card",
            )}
          />
        ),
      )}
    </span>
  );
}

function Line({
  line,
  events,
  finished,
}: {
  line: PublicLineupLine;
  events: PublicEvent[];
  finished: boolean;
}) {
  const benched = finished && !line.appeared;
  return (
    <li className={cn("flex min-h-12 items-center gap-2 py-1", benched && "opacity-60")}>
      <span className="w-7 shrink-0 text-center font-display text-lg font-bold tabular-nums">
        {line.jerseyNumber ?? "–"}
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <Link
          href={`/players/${line.personId}`}
          className="truncate text-[15px] font-semibold hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          {line.fullName}
        </Link>
        {benched && <span className="text-[12px] text-text-muted">Didn&apos;t come on</span>}
      </span>
      <EventIcons events={events} />
      <PositionChip position={line.position} />
    </li>
  );
}

function TeamLineup({
  team,
  lines,
  events,
  finished,
}: {
  team: MatchTeam | null;
  lines: PublicLineupLine[];
  events: PublicEvent[];
  finished: boolean;
}) {
  const name = team?.name ?? "TBD";
  const starters = lines.filter((line) => line.isStarter);
  const subs = lines.filter((line) => !line.isStarter);
  const eventsOf = (personId: string) => events.filter((event) => event.personId === personId);

  return (
    <section aria-label={`${name} lineup`} className="flex min-w-0 flex-col gap-2">
      <h3 className="flex items-center gap-2 border-b border-border pb-2 font-display text-lg font-bold">
        {team && (
          <TeamBadge
            name={team.name}
            shortName={team.shortName}
            logoUrl={team.logoUrl}
            color={team.color}
            size={28}
          />
        )}
        <span className="min-w-0 truncate">{name}</span>
      </h3>
      {lines.length === 0 ? (
        <p className="py-2 text-[15px] text-text-muted">The team sheet isn&apos;t in yet.</p>
      ) : (
        <>
          <ul aria-label={`${name} starters`} className="flex flex-col">
            {starters.map((line) => (
              <Line
                key={line.personId}
                line={line}
                events={eventsOf(line.personId)}
                finished={finished}
              />
            ))}
          </ul>
          {subs.length > 0 && (
            <>
              <p className="flex items-center gap-3 text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
                <span aria-hidden className="h-px flex-1 bg-border" />
                Subs
                <span aria-hidden className="h-px flex-1 bg-border" />
              </p>
              <ul aria-label={`${name} subs`} className="flex flex-col">
                {subs.map((line) => (
                  <Line
                    key={line.personId}
                    line={line}
                    events={eventsOf(line.personId)}
                    finished={finished}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}

export function LineupList({ match }: { match: PublicMatch }) {
  const finished = match.status === "finished";
  return (
    <div className="grid gap-8 sm:grid-cols-2 sm:gap-6">
      <TeamLineup
        team={match.home}
        lines={match.lineups.home}
        events={match.events}
        finished={finished}
      />
      <TeamLineup
        team={match.away}
        lines={match.lineups.away}
        events={match.events}
        finished={finished}
      />
    </div>
  );
}
