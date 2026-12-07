import type { EventType } from "@/lib/validations/match";

import type { ConsoleEvent } from "../queries";

// The match console's queue of event writes (teckstack.md 6.2; design.md 10.6 SaveStatus;
// step 3.5). Every event tap becomes an entry with an operation key made on the device; entries
// wait on the phone (IndexedDB, see db.ts) until the server has them, so a refresh or a dropped
// signal loses nothing and a retry can't write twice (schema.md 4.6 operation_keys). This file
// holds the pure rules: how queued entries change the timeline, when an entry is reflected in the
// server's data, how long to wait before trying again, and what the save status says.

export type EventFields = {
  type: EventType;
  personId: string;
  assistPersonId: string | null;
  minute: number | null;
};

export type QueuedOperation =
  | { kind: "record_event"; teamId: string; event: EventFields }
  | { kind: "update_event"; eventId: string; event: EventFields }
  | { kind: "delete_event"; eventId: string };

export type EntryStatus = "pending" | "failed" | "saved";

export type QueueEntry = QueuedOperation & {
  /** The operation key, made on the device; also the entry's id. */
  key: string;
  matchId: string;
  /** ISO time on the device when it was tapped (queue order). */
  createdAt: string;
  /** Sends tried so far (a sent request may have reached the server even if it failed here). */
  attempts: number;
  /** pending: waiting to send · failed: the server refused it · saved: done, until the page shows it. */
  status: EntryStatus;
  error: string | null;
  /** record_event: the new event's id, once saved. */
  createdEventId: string | null;
  savedAt: string | null;
};

export type EventSync = {
  key: string;
  change: "create" | "update" | "delete";
  state: "pending" | "failed";
  error: string | null;
  /** True once a send was tried: the entry can't be taken back, the server may already have it. */
  sent: boolean;
};

export type DisplayEvent = ConsoleEvent & {
  /** The newest unsaved change to this event, if any. */
  sync: EventSync | null;
  /** A delete is waiting to be sent: shown struck through. */
  removed: boolean;
};

export const PENDING_PREFIX = "pending:";

function syncOf(
  entry: QueueEntry,
  change: EventSync["change"],
  sendingKey: string | null,
): EventSync | null {
  if (entry.status === "saved") return null;
  return {
    key: entry.key,
    change,
    state: entry.status,
    error: entry.error,
    sent: entry.attempts > 0 || entry.key === sendingKey,
  };
}

/**
 * The timeline as the console shows it: the server's events with the queued updates and deletes
 * laid over them, then the queued new events (oldest first). Saved entries keep showing until the
 * server's data has them, so nothing flickers away between the save and the refresh.
 * `sendingKey` is the entry being sent right now (it counts as sent).
 */
export function applyPending(
  events: ConsoleEvent[],
  entries: QueueEntry[],
  sendingKey: string | null = null,
): DisplayEvent[] {
  const ids = new Set(events.map((event) => event.id));
  const ordered = [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const shown: DisplayEvent[] = events.map((event) => ({ ...event, sync: null, removed: false }));
  const byId = new Map(shown.map((event) => [event.id, event]));
  const hidden = new Set<string>();

  for (const entry of ordered) {
    if (entry.kind === "record_event") {
      if (entry.status === "saved" && entry.createdEventId && ids.has(entry.createdEventId))
        continue;
      const created: DisplayEvent = {
        id: entry.createdEventId ?? `${PENDING_PREFIX}${entry.key}`,
        teamId: entry.teamId,
        ...entry.event,
        createdAt: entry.createdAt,
        sync: syncOf(entry, "create", sendingKey),
        removed: false,
      };
      shown.push(created);
      byId.set(created.id, created);
      continue;
    }
    const target = byId.get(entry.eventId);
    if (!target) continue;
    if (entry.kind === "update_event") {
      Object.assign(target, entry.event);
      const sync = syncOf(entry, "update", sendingKey);
      // a failure stays visible until it's retried or discarded
      if (sync && (sync.state === "failed" || target.sync?.state !== "failed")) target.sync = sync;
    } else if (entry.status === "saved") {
      hidden.add(target.id);
    } else {
      target.removed = true;
      target.sync = syncOf(entry, "delete", sendingKey);
    }
  }
  return shown.filter((event) => !hidden.has(event.id));
}

/** The last event Undo would take back (the newest one not already being deleted). */
export function lastEvent(events: DisplayEvent[]): DisplayEvent | null {
  for (let index = events.length - 1; index >= 0; index -= 1) {
    if (!events[index]!.removed) return events[index]!;
  }
  return null;
}

/** Whether a queued entry can still be taken back without a trace (never sent, or refused). */
export function canWithdraw(sync: EventSync): boolean {
  return sync.state === "failed" || !sync.sent;
}

const SAVED_KEEP_MS = 60_000;

/**
 * Whether the server's data already shows a saved entry, so it can be forgotten. A saved entry
 * older than a minute is forgotten anyway (another admin may have changed the event since).
 */
export function isReflected(entry: QueueEntry, events: ConsoleEvent[], now: number): boolean {
  if (entry.status !== "saved") return false;
  if (entry.savedAt && now - Date.parse(entry.savedAt) > SAVED_KEEP_MS) return true;
  if (entry.kind === "record_event") {
    return (
      entry.createdEventId === null || events.some((event) => event.id === entry.createdEventId)
    );
  }
  const event = events.find((candidate) => candidate.id === entry.eventId);
  if (entry.kind === "delete_event") return !event;
  return (
    !event ||
    (event.type === entry.event.type &&
      event.personId === entry.event.personId &&
      event.assistPersonId === entry.event.assistPersonId &&
      event.minute === entry.event.minute)
  );
}

/** Wait before the next try after `failures` dropped sends in a row: 2, 4, 8, 16, then 30 s. */
export function retryDelay(failures: number): number {
  return Math.min(30_000, 2_000 * 2 ** Math.max(0, failures - 1));
}

export type SaveState =
  | { kind: "saved" }
  | { kind: "saving" }
  | { kind: "pending"; count: number }
  | { kind: "failed"; count: number };

/**
 * The console header's save status (design.md 10.6): Saving… while anything is being sent, else
 * Failed — Retry when something was refused or couldn't be sent, else Pending sync with the count
 * of entries waiting, else Saved ✓.
 */
export function saveState(input: {
  entries: QueueEntry[];
  sending: boolean;
  directSaving: boolean;
  directFailed: boolean;
}): SaveState {
  if (input.sending || input.directSaving) return { kind: "saving" };
  const failed =
    input.entries.filter((entry) => entry.status === "failed").length +
    (input.directFailed ? 1 : 0);
  if (failed > 0) return { kind: "failed", count: failed };
  const pending = input.entries.filter((entry) => entry.status === "pending").length;
  if (pending > 0) return { kind: "pending", count: pending };
  return { kind: "saved" };
}
