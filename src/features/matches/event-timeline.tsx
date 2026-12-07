"use client";

import { Loader2, Pencil, Trash2 } from "lucide-react";
import { useState } from "react";

import { BallIcon } from "@/components/brand/icons/football-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { MINUTE_MAX } from "@/lib/utilities/match-clock";
import { EVENT_LABELS, EVENT_TYPES, timelineOrder, type EventType } from "@/lib/validations/match";

import { deleteEvent, updateEvent } from "./actions";
import { ConsoleError, useConsoleAction } from "./match-console";
import type { ConsoleEvent, ConsoleMatch, ConsoleTeam } from "./queries";

// The console's event list (appflow.md 8c "Events show in a timeline that can be edited";
// step 3.4): latest minute first (timelineOrder). Live: tap an event to change its type, player, assist or minute
// (update_event), or delete it. Finished: read-only.

function teamOf(match: ConsoleMatch, teamId: string): ConsoleTeam | null {
  return match.home?.id === teamId ? match.home : match.away?.id === teamId ? match.away : null;
}

function nameIn(team: ConsoleTeam | null, personId: string | null) {
  if (!personId) return null;
  return team?.lineup.find((line) => line.personId === personId)?.fullName ?? "Player";
}

/** "23' Goal, Rahim (assist Karim), BBU" for confirms and screen readers. */
export function describeEvent(event: ConsoleEvent, match: ConsoleMatch): string {
  const team = teamOf(match, event.teamId);
  const assist = nameIn(team, event.assistPersonId);
  return [
    event.minute !== null ? `${event.minute}'` : null,
    `${EVENT_LABELS[event.type]}, ${nameIn(team, event.personId)}${assist ? ` (assist ${assist})` : ""}`,
    team?.shortName,
  ]
    .filter(Boolean)
    .join(" ");
}

function EventMark({ type }: { type: EventType }) {
  if (type === "yellow_card" || type === "red_card") {
    return (
      <span
        aria-hidden
        className={cn(
          "h-5 w-3.5 rounded-[2px]",
          type === "yellow_card" ? "bg-yellow-card" : "bg-red-card",
        )}
      />
    );
  }
  return (
    <BallIcon
      aria-hidden
      className={cn("size-5", type === "own_goal" ? "text-loss" : "text-primary")}
    />
  );
}

export function EventTimeline({ match, editable }: { match: ConsoleMatch; editable: boolean }) {
  const [editing, setEditing] = useState<ConsoleEvent | null>(null);
  const events = timelineOrder(match.events);

  return (
    <section aria-labelledby="timeline-heading" className="flex flex-col gap-3">
      <h2 id="timeline-heading" className="font-display text-xl font-bold">
        Events
      </h2>
      {events.length === 0 ? (
        <p className="text-[15px] text-text-muted">No events yet.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {events.map((event) => {
            const team = teamOf(match, event.teamId);
            const assist = nameIn(team, event.assistPersonId);
            const body = (
              <>
                <span
                  aria-hidden
                  className="h-8 w-1 shrink-0 rounded-full"
                  style={{ background: team?.color }}
                />
                <span className="w-10 shrink-0 font-display font-bold tabular-nums">
                  {event.minute !== null ? `${event.minute}'` : "–"}
                </span>
                <EventMark type={event.type} />
                <span className="min-w-0 flex-1 text-left text-[15px]">
                  <span className="font-medium">{nameIn(team, event.personId)}</span>
                  <span className="text-text-muted">
                    {" "}
                    · {EVENT_LABELS[event.type]}
                    {assist ? ` · assist ${assist}` : ""}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-text-muted">
                  {team?.shortName}
                </span>
                {editable && <Pencil aria-hidden className="size-4 shrink-0 text-text-subtle" />}
              </>
            );
            return (
              <li key={event.id}>
                {editable ? (
                  <button
                    type="button"
                    onClick={() => setEditing(event)}
                    aria-label={`Edit: ${describeEvent(event, match)}`}
                    className="flex min-h-14 w-full items-center gap-3 rounded-md border border-border bg-surface px-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    {body}
                  </button>
                ) : (
                  <div className="flex min-h-12 items-center gap-3 rounded-md border border-border bg-surface px-3">
                    {body}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {editable && (
        <Sheet open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
          <SheetContent
            side="bottom"
            className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
            aria-describedby="edit-event-description"
          >
            {editing && (
              <EditEventForm
                key={editing.id}
                match={match}
                event={editing}
                onDone={() => setEditing(null)}
              />
            )}
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}

const SELECT =
  "h-14 w-full min-w-0 rounded-md border border-border bg-surface px-3 text-[15px] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none";

function EditEventForm({
  match,
  event,
  onDone,
}: {
  match: ConsoleMatch;
  event: ConsoleEvent;
  onDone: () => void;
}) {
  const { pending, error, setError, run } = useConsoleAction();
  const team = teamOf(match, event.teamId);
  const [type, setType] = useState<EventType>(event.type);
  const [personId, setPersonId] = useState(event.personId);
  const [assistId, setAssistId] = useState(event.assistPersonId ?? "");
  const [minute, setMinute] = useState(event.minute !== null ? String(event.minute) : "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const lineup = team?.lineup ?? [];

  function save() {
    const trimmed = minute.trim();
    if (trimmed !== "" && (!/^\d{1,3}$/.test(trimmed) || Number(trimmed) > MINUTE_MAX)) {
      setError(`The minute is 0–${MINUTE_MAX}, or empty.`);
      return;
    }
    const assist = type === "goal" && assistId && assistId !== personId ? assistId : null;
    run(
      (operationKey) =>
        updateEvent(
          match.id,
          event.id,
          {
            type,
            personId,
            assistPersonId: assist,
            minute: trimmed === "" ? null : Number(trimmed),
          },
          operationKey,
        ),
      onDone,
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <SheetHeader className="p-0 pr-12">
        <SheetTitle className="font-display text-2xl font-bold">Edit event</SheetTitle>
        <SheetDescription id="edit-event-description" className="text-[15px]">
          {team?.name}. The team stays the same; delete and record it again to change it.
        </SheetDescription>
      </SheetHeader>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[13px] font-medium tracking-[0.04em] uppercase">What</legend>
        <div className="grid grid-cols-2 gap-2">
          {EVENT_TYPES.map((option) => (
            <label
              key={option}
              className={cn(
                "flex min-h-14 cursor-pointer items-center justify-center rounded-md border px-2 text-[15px] font-medium has-focus-visible:ring-2 has-focus-visible:ring-ring",
                type === option ? "border-primary bg-primary/10 text-primary" : "border-border",
              )}
            >
              <input
                type="radio"
                name="event-type"
                className="sr-only"
                checked={type === option}
                onChange={() => setType(option)}
              />
              {EVENT_LABELS[option]}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-2">
        <label
          htmlFor="edit-event-player"
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          {type === "goal" ? "Scorer" : "Player"}
        </label>
        <select
          id="edit-event-player"
          className={SELECT}
          value={personId}
          onChange={(change) => setPersonId(change.target.value)}
        >
          {lineup.map((line) => (
            <option key={line.personId} value={line.personId}>
              {line.jerseyNumber ?? "–"} · {line.fullName}
            </option>
          ))}
        </select>
      </div>
      {type === "goal" && (
        <div className="flex flex-col gap-2">
          <label
            htmlFor="edit-event-assist"
            className="text-[13px] font-medium tracking-[0.04em] uppercase"
          >
            Assist
          </label>
          <select
            id="edit-event-assist"
            className={SELECT}
            value={assistId}
            onChange={(change) => setAssistId(change.target.value)}
          >
            <option value="">No assist</option>
            {lineup
              .filter((line) => line.personId !== personId)
              .map((line) => (
                <option key={line.personId} value={line.personId}>
                  {line.jerseyNumber ?? "–"} · {line.fullName}
                </option>
              ))}
          </select>
        </div>
      )}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="edit-event-minute"
          className="text-[13px] font-medium tracking-[0.04em] uppercase"
        >
          Minute
        </label>
        <Input
          id="edit-event-minute"
          inputMode="numeric"
          maxLength={3}
          className="h-14 w-28 text-lg"
          value={minute}
          onChange={(change) => setMinute(change.target.value)}
        />
      </div>

      <ConsoleError error={error} />
      {confirmDelete ? (
        <div
          role="alertdialog"
          aria-label="Delete this event?"
          className="flex flex-wrap items-center gap-3 rounded-md border border-loss/40 bg-loss/10 p-3"
        >
          <p className="flex-1 text-[15px]">Delete this event?</p>
          <Button
            type="button"
            variant="destructive"
            disabled={pending}
            onClick={() =>
              run((operationKey) => deleteEvent(match.id, event.id, operationKey), onDone)
            }
          >
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            Delete
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirmDelete(false)}
          >
            Keep
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button type="button" size="lg" disabled={pending} onClick={save}>
            {pending && <Loader2 aria-hidden className="animate-spin" />}
            Save changes
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={pending}
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 aria-hidden />
            Delete
          </Button>
        </div>
      )}
    </div>
  );
}
