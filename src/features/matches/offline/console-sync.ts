"use client";

import { liveQuery } from "dexie";
import { useMemo } from "react";
import { create } from "zustand";

import { deleteEvent, recordEvent, updateEvent, type ConsoleResult } from "../actions";
import type { ConsoleEvent } from "../queries";
import { queueDb } from "./db";
import {
  applyPending,
  isReflected,
  retryDelay,
  type DisplayEvent,
  type QueuedOperation,
  type QueueEntry,
} from "./operations";

// The console's sync engine and state (teckstack.md 6.2; design.md 10.6 SaveStatus; step 3.5).
//
// Event writes (record, update, delete) go into the device queue (db.ts) and show in the
// timeline at once; the engine sends them one at a time, oldest first, each with its own
// operation key, so a retry after a dropped signal replays the server's first answer instead of
// writing twice. A send that doesn't get an answer stays pending and is tried again after 2, 4,
// 8, 16, then every 30 s, and straight away when the phone comes back online, the tab comes back
// into view or the admin taps Pending sync. A send the server refuses is marked failed: it stays
// in the timeline in red until it's retried or discarded. Other tabs see the same queue (Dexie
// live queries), and a Web Lock lets only one tab send at a time.
//
// The other console writes (team sheets, kickoff, full time, reopen) need the server's answer
// before the screen can move on, so they aren't queued: useConsoleAction reports them here while
// they're saving, and when one gets no answer the header offers Failed — Retry, which sends it
// again with the same key.

type ConsoleSyncState = {
  /** Every queued entry on this device, oldest first (all matches). */
  entries: QueueEntry[];
  /** The key being sent right now. */
  sendingKey: string | null;
  online: boolean;
  /** Unqueued console writes in progress. */
  directSaving: number;
  /** Sends the last unqueued write again with the same key, after it got no answer. */
  directRetry: (() => void) | null;
  /** The device queue couldn't be opened (e.g. storage blocked): writes go straight out. */
  storageBroken: boolean;
  /** The server's refusal of a write sent without the queue, shown above the event pad. */
  notice: string | null;
};

export const useConsoleSync = create<ConsoleSyncState>(() => ({
  entries: [],
  sendingKey: null,
  online: true,
  directSaving: 0,
  directRetry: null,
  storageBroken: false,
  notice: null,
}));

const LOCK = "legacy-console-queue";

type SendResult = ConsoleResult & { eventId?: string };

function send(entry: QueueEntry): Promise<SendResult> {
  switch (entry.kind) {
    case "record_event":
      return recordEvent(entry.matchId, entry.teamId, entry.event, entry.key);
    case "update_event":
      return updateEvent(entry.matchId, entry.eventId, entry.event, entry.key);
    case "delete_event":
      return deleteEvent(entry.matchId, entry.eventId, entry.key);
  }
}

let onSynced: (() => void) | null = null;
let flushing = false;
let again = false;
let failures = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function schedule(ms: number) {
  clearTimeout(timer);
  timer = setTimeout(flushQueue, ms);
}

const isOnline = () => typeof navigator === "undefined" || navigator.onLine !== false;

async function drain() {
  const db = queueDb();
  let synced = false;
  while (isOnline()) {
    const next = await db.operations
      .orderBy("createdAt")
      .filter((entry) => entry.status === "pending")
      .first();
    if (!next) break;

    useConsoleSync.setState({ sendingKey: next.key });
    let result: SendResult | null;
    try {
      result = await send(next);
    } catch {
      result = null; // no answer: offline, a dropped connection, a server crash
    } finally {
      useConsoleSync.setState({ sendingKey: null });
    }
    const attempts = next.attempts + 1;
    // A refusal for a key this device already sent once means the first try is still running on
    // the server (operation_keys is unique): ask again later and get the stored answer.
    const racing = result !== null && !result.ok && result.code === "23505" && next.attempts > 0;

    if (result?.ok) {
      failures = 0;
      synced = true;
      await db.operations.update(next.key, {
        attempts,
        status: "saved",
        error: null,
        createdEventId: result.eventId ?? null,
        savedAt: new Date().toISOString(),
      });
    } else if (result === null || racing) {
      failures += 1;
      await db.operations.update(next.key, { attempts });
      schedule(retryDelay(failures));
      break;
    } else {
      await db.operations.update(next.key, { attempts, status: "failed", error: result.error });
    }
  }
  if (synced) onSynced?.();
}

/** Sends whatever is pending, if this tab may (browser only; safe to call any time). */
export function flushQueue() {
  if (typeof window === "undefined" || useConsoleSync.getState().storageBroken) return;
  if (flushing) {
    again = true;
    return;
  }
  flushing = true;
  clearTimeout(timer);
  const run = async () => {
    try {
      do {
        again = false;
        await drain();
      } while (again);
    } catch (error) {
      console.warn("Console queue:", error);
      schedule(retryDelay(++failures));
    } finally {
      flushing = false;
    }
  };
  if (navigator.locks) {
    void navigator.locks.request(LOCK, { ifAvailable: true }, async (lock) => {
      if (lock) return run();
      // another tab is sending; look again shortly in case it has just finished
      flushing = false;
      schedule(1_000);
    });
  } else {
    void run();
  }
}

/** Queues an event write for this match and starts sending. */
export async function enqueue(matchId: string, operation: QueuedOperation): Promise<void> {
  const entry = {
    ...operation,
    key: crypto.randomUUID(),
    matchId,
    createdAt: new Date().toISOString(),
    attempts: 0,
    status: "pending",
    error: null,
    createdEventId: null,
    savedAt: null,
  } as QueueEntry;
  if (useConsoleSync.getState().storageBroken) {
    await sendNow(entry);
    return;
  }
  try {
    await queueDb().operations.add(entry);
  } catch (error) {
    console.warn("Console queue unavailable, sending directly:", error);
    useConsoleSync.setState({ storageBroken: true });
    await sendNow(entry);
    return;
  }
  flushQueue();
}

/** Without a device queue: send at once and report through the header like other writes. */
async function sendNow(entry: QueueEntry) {
  const attempt = async (): Promise<void> => {
    useConsoleSync.setState((state) => ({
      directSaving: state.directSaving + 1,
      directRetry: null,
      notice: null,
    }));
    try {
      const result = await send(entry);
      useConsoleSync.setState((state) => ({
        directSaving: state.directSaving - 1,
        notice: result.ok ? null : result.error,
      }));
      if (result.ok) onSynced?.();
    } catch {
      useConsoleSync.setState((state) => ({
        directSaving: state.directSaving - 1,
        directRetry: () => void attempt(),
      }));
    }
  };
  await attempt();
}

/** Takes an entry back (never sent, or refused) or forgets a refused one. */
export async function discardEntry(key: string) {
  const { sendingKey } = useConsoleSync.getState();
  if (sendingKey === key) return;
  await queueDb().operations.delete(key);
}

/** Tries a refused entry again with the same key (a refused call stores no key, schema.md 6). */
export async function retryEntry(key: string) {
  await queueDb().operations.update(key, { status: "pending", error: null });
  failures = 0;
  flushQueue();
}

/** The header's Retry: refused entries go back in line, and the last unqueued write is resent. */
export async function retryAll() {
  const db = queueDb();
  const { directRetry, storageBroken } = useConsoleSync.getState();
  if (directRetry) {
    useConsoleSync.setState({ directRetry: null });
    directRetry();
  }
  if (storageBroken) return;
  await db.operations.where("status").equals("failed").modify({ status: "pending", error: null });
  failures = 0;
  flushQueue();
}

/** "Pending sync": try now instead of waiting for the next retry. */
export function sendNowTapped() {
  failures = 0;
  flushQueue();
}

/** Forgets saved entries the server's data already shows. */
export async function pruneSaved(matchId: string, events: ConsoleEvent[]) {
  const { entries } = useConsoleSync.getState();
  const now = Date.now();
  const done = entries
    .filter((entry) => entry.matchId === matchId && isReflected(entry, events, now))
    .map((entry) => entry.key);
  if (done.length) await queueDb().operations.bulkDelete(done);
}

/** Unqueued console writes (useConsoleAction) report here so the header can show them. */
export const directWrites = {
  begin() {
    useConsoleSync.setState((state) => ({
      directSaving: state.directSaving + 1,
      directRetry: null,
    }));
  },
  end(retry: (() => void) | null) {
    useConsoleSync.setState((state) => ({
      directSaving: Math.max(0, state.directSaving - 1),
      directRetry: retry,
    }));
  },
};

/**
 * Starts the engine while a console is open: mirrors the queue into the store, follows the
 * connection, and sends. `synced` runs after a batch reaches the server (refreshes the page).
 * Returns the cleanup.
 */
export function startConsoleSync(synced: () => void): () => void {
  onSynced = synced;
  useConsoleSync.setState({ online: isOnline() });

  let subscription: { unsubscribe(): void } | null = null;
  try {
    const db = queueDb();
    // entries saved before this page loaded are in its data already
    void db.operations
      .where("status")
      .equals("saved")
      .delete()
      .catch(() => {});
    subscription = liveQuery(() => db.operations.orderBy("createdAt").toArray()).subscribe({
      next: (entries) => useConsoleSync.setState({ entries }),
      error: (error) => {
        console.warn("Console queue unavailable:", error);
        useConsoleSync.setState({ storageBroken: true });
      },
    });
  } catch (error) {
    console.warn("Console queue unavailable:", error);
    useConsoleSync.setState({ storageBroken: true });
  }

  const online = () => {
    useConsoleSync.setState({ online: true });
    failures = 0;
    flushQueue();
  };
  const offline = () => useConsoleSync.setState({ online: false });
  const visible = () => {
    if (document.visibilityState === "visible") flushQueue();
  };
  window.addEventListener("online", online);
  window.addEventListener("offline", offline);
  document.addEventListener("visibilitychange", visible);
  flushQueue();

  return () => {
    subscription?.unsubscribe();
    window.removeEventListener("online", online);
    window.removeEventListener("offline", offline);
    document.removeEventListener("visibilitychange", visible);
    clearTimeout(timer);
    if (onSynced === synced) onSynced = null;
  };
}

/** The match's timeline with this device's queued writes laid over it (operations.ts). */
export function useDisplayEvents(matchId: string, events: ConsoleEvent[]): DisplayEvent[] {
  const entries = useConsoleSync((sync) => sync.entries);
  const sendingKey = useConsoleSync((sync) => sync.sendingKey);
  return useMemo(
    () =>
      applyPending(
        events,
        entries.filter((entry) => entry.matchId === matchId),
        sendingKey,
      ),
    [entries, events, matchId, sendingKey],
  );
}
