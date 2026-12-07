"use client";

import { Clock, Pencil, RotateCcw, Trash2, TriangleAlert } from "lucide-react";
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

import { ConsoleError } from "./match-console";
import { discardEntry, enqueue, retryEntry } from "./offline/console-sync";
import { canWithdraw, type DisplayEvent, type EventSync } from "./offline/operations";
import type { ConsoleEvent, ConsoleMatch, ConsoleTeam } from "./queries";

// The console's event list (appflow.md 8c "Events show in a timeline that can be edited";
// step 3.4): latest minute first (timelineOrder). Live: tap an event to change its type, player,
// assist or minute (update_event), or delete it. Finished: read-only.
//
// Step 3.5: the list includes this phone's queued writes (offline/operations.ts applyPending).
// A write that hasn't reached the server gets a small clock icon and an amber left border
// (design.md 10.7 "Pending events"), one the server refused a red left border and its reason; a
// queued delete shows struck through. Tapping one of those opens
// a sheet to retry, discard or take it back instead of the edit form.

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

function SyncNote({ sync }: { sync: EventSync }) {
  if (sync.state === "failed") {
    return (
      <span className="flex items-center gap-1 text-[13px] font-medium text-loss">
        <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
        Not saved{sync.error ? `: ${sync.error}` : ""}
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-[13px] font-medium text-warning">
      <Clock aria-hidden className="size-3.5 shrink-0" />
      {sync.change === "delete" ? "Delete waiting to save" : "Waiting to save"}
    </span>
  );
}

const asDisplay = (events: ConsoleEvent[]): DisplayEvent[] =>
  events.map((event) => ({ ...event, sync: null, removed: false }));

export function EventTimeline({
  match,
  editable,
  events: shownEvents,
}: {
  match: ConsoleMatch;
  editable: boolean;
  /** The events with this phone's queued writes (useDisplayEvents); the server's otherwise. */
  events?: DisplayEvent[];
}) {
  const [editing, setEditing] = useState<DisplayEvent | null>(null);
  const [syncing, setSyncing] = useState<DisplayEvent | null>(null);
  const events = timelineOrder(shownEvents ?? asDisplay(match.events));
  // keep the open sheet on the current version of its event
  const syncTarget = syncing ? events.find((event) => event.id === syncing.id) : undefined;
  // once that write is saved (or gone) the sheet has nothing left to say
  if (syncing && !syncTarget?.sync) setSyncing(null);
  const opensSync = (event: DisplayEvent) =>
    event.sync !== null && (event.sync.state === "failed" || event.sync.change !== "update");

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
                  className={cn("h-8 w-1 shrink-0 rounded-full", event.sync && "opacity-50")}
                  style={{ background: team?.color }}
                />
                <span className="w-10 shrink-0 font-display font-bold tabular-nums">
                  {event.minute !== null ? `${event.minute}'` : "–"}
                </span>
                <EventMark type={event.type} />
                <span className="min-w-0 flex-1 py-1.5 text-left text-[15px]">
                  <span className={cn(event.removed && "line-through opacity-60")}>
                    <span className="font-medium">{nameIn(team, event.personId)}</span>
                    <span className="text-text-muted">
                      {" "}
                      · {EVENT_LABELS[event.type]}
                      {assist ? ` · assist ${assist}` : ""}
                    </span>
                  </span>
                  {event.sync && <SyncNote sync={event.sync} />}
                </span>
                <span className="shrink-0 text-[13px] font-semibold text-text-muted">
                  {team?.shortName}
                </span>
                {editable && !opensSync(event) && (
                  <Pencil aria-hidden className="size-4 shrink-0 text-text-subtle" />
                )}
              </>
            );
            const label = opensSync(event)
              ? `${event.sync?.state === "failed" ? "Not saved" : "Waiting to save"}: ${describeEvent(event, match)}`
              : `Edit: ${describeEvent(event, match)}`;
            return (
              <li key={event.id}>
                {editable ? (
                  <button
                    type="button"
                    onClick={() => (opensSync(event) ? setSyncing(event) : setEditing(event))}
                    aria-label={label}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 rounded-md border bg-surface px-3 hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                      event.sync?.state === "failed"
                        ? "border-l-4 border-border border-l-loss"
                        : event.sync
                          ? "border-l-4 border-border border-l-warning"
                          : "border-border",
                    )}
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
      {editable && (
        <Sheet open={Boolean(syncTarget?.sync)} onOpenChange={(open) => !open && setSyncing(null)}>
          <SheetContent
            side="bottom"
            className="overflow-y-auto p-4 pb-8 data-[side=bottom]:max-h-dvh"
            aria-describedby="sync-event-description"
          >
            {syncTarget?.sync && (
              <SyncSheetBody
                match={match}
                event={syncTarget}
                sync={syncTarget.sync}
                onDone={() => setSyncing(null)}
              />
            )}
          </SheetContent>
        </Sheet>
      )}
    </section>
  );
}

const CHANGE_WORDS: Record<EventSync["change"], string> = {
  create: "This event",
  update: "This change",
  delete: "This delete",
};

/** A queued write that isn't on the server: retry or discard it, or take it back (step 3.5). */
function SyncSheetBody({
  match,
  event,
  sync,
  onDone,
}: {
  match: ConsoleMatch;
  event: DisplayEvent;
  sync: EventSync;
  onDone: () => void;
}) {
  const failed = sync.state === "failed";
  const what = CHANGE_WORDS[sync.change];
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-5">
      <SheetHeader className="p-0 pr-12">
        <SheetTitle className="font-display text-2xl font-bold">
          {failed ? "Not saved" : "Waiting to save"}
        </SheetTitle>
        <SheetDescription id="sync-event-description" className="text-[15px]">
          {describeEvent(event, match)}
        </SheetDescription>
      </SheetHeader>
      {failed ? (
        <ConsoleError
          error={`The server refused it${sync.error ? `: ${sync.error}` : "."} Try again, or discard it and record it again.`}
        />
      ) : (
        <p className="text-[15px] text-text-muted">
          {what} is kept on this phone and sent as soon as there&apos;s a connection.
          {sync.sent && " It may already be on its way, so it can't be taken back now."}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        {failed && (
          <Button
            type="button"
            size="lg"
            onClick={() => {
              void retryEntry(sync.key);
              onDone();
            }}
          >
            <RotateCcw aria-hidden />
            Try again
          </Button>
        )}
        {canWithdraw(sync) ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={() => {
              void discardEntry(sync.key);
              onDone();
            }}
          >
            <Trash2 aria-hidden />
            {failed ? "Discard" : sync.change === "create" ? "Remove it" : "Cancel it"}
          </Button>
        ) : (
          <Button type="button" size="lg" variant="outline" onClick={onDone}>
            Close
          </Button>
        )}
      </div>
    </div>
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
  const [error, setError] = useState<string | null>(null);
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
    void enqueue(match.id, {
      kind: "update_event",
      eventId: event.id,
      event: {
        type,
        personId,
        assistPersonId: assist,
        minute: trimmed === "" ? null : Number(trimmed),
      },
    });
    onDone();
  }

  function remove() {
    void enqueue(match.id, { kind: "delete_event", eventId: event.id });
    onDone();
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
          <Button type="button" variant="destructive" onClick={remove}>
            Delete
          </Button>
          <Button type="button" variant="outline" onClick={() => setConfirmDelete(false)}>
            Keep
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Button type="button" size="lg" onClick={save}>
            Save changes
          </Button>
          <Button type="button" size="lg" variant="outline" onClick={() => setConfirmDelete(true)}>
            <Trash2 aria-hidden />
            Delete
          </Button>
        </div>
      )}
    </div>
  );
}
