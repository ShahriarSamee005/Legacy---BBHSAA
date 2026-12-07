import { describe, expect, it } from "vitest";

import type { ConsoleEvent } from "../queries";
import {
  applyPending,
  canWithdraw,
  isReflected,
  lastEvent,
  PENDING_PREFIX,
  retryDelay,
  saveState,
  type QueueEntry,
} from "./operations";

const event = (id: string, fields: Partial<ConsoleEvent> = {}): ConsoleEvent => ({
  id,
  teamId: "home",
  type: "goal",
  personId: "p1",
  assistPersonId: null,
  minute: 10,
  createdAt: "2026-12-20T09:10:00.000Z",
  ...fields,
});

let n = 0;
const entry = (fields: Partial<QueueEntry> & Pick<QueueEntry, "kind">): QueueEntry => {
  n += 1;
  return {
    key: `key-${n}`,
    matchId: "m1",
    createdAt: `2026-12-20T09:${String(20 + n).padStart(2, "0")}:00.000Z`,
    attempts: 0,
    status: "pending",
    error: null,
    createdEventId: null,
    savedAt: null,
    ...fields,
  } as QueueEntry;
};

const goal = { type: "goal" as const, personId: "p2", assistPersonId: null, minute: 30 };

describe("applyPending", () => {
  it("shows the server's events untouched when nothing is queued", () => {
    const shown = applyPending([event("e1")], []);
    expect(shown).toEqual([{ ...event("e1"), sync: null, removed: false }]);
  });

  it("adds a queued event after the server's, marked waiting", () => {
    const queued = entry({ kind: "record_event", teamId: "away", event: goal });
    const shown = applyPending([event("e1")], [queued]);
    expect(shown).toHaveLength(2);
    expect(shown[1]).toMatchObject({
      id: `${PENDING_PREFIX}${queued.key}`,
      teamId: "away",
      personId: "p2",
      minute: 30,
      sync: { key: queued.key, change: "create", state: "pending", sent: false },
    });
  });

  it("counts the entry being sent, or tried before, as sent", () => {
    const fresh = entry({ kind: "record_event", teamId: "home", event: goal });
    const tried = entry({ kind: "record_event", teamId: "home", event: goal, attempts: 1 });
    const [a, b] = applyPending([], [fresh, tried], fresh.key);
    expect(a!.sync?.sent).toBe(true);
    expect(b!.sync?.sent).toBe(true);
  });

  it("lays queued updates over the server's event, newest last", () => {
    const shown = applyPending(
      [event("e1")],
      [
        entry({ kind: "update_event", eventId: "e1", event: { ...goal, minute: 11 } }),
        entry({ kind: "update_event", eventId: "e1", event: { ...goal, minute: 12 } }),
      ],
    );
    expect(shown[0]).toMatchObject({ minute: 12, personId: "p2", sync: { change: "update" } });
  });

  it("keeps a refused update visible even when a later one is waiting", () => {
    const refused = entry({
      kind: "update_event",
      eventId: "e1",
      event: goal,
      status: "failed",
      error: "No.",
    });
    const later = entry({ kind: "update_event", eventId: "e1", event: { ...goal, minute: 40 } });
    const [shown] = applyPending([event("e1")], [refused, later]);
    expect(shown!.sync).toMatchObject({ key: refused.key, state: "failed", error: "No." });
    expect(shown!.minute).toBe(40);
  });

  it("strikes through an event with a delete waiting", () => {
    const [shown] = applyPending([event("e1")], [entry({ kind: "delete_event", eventId: "e1" })]);
    expect(shown).toMatchObject({ removed: true, sync: { change: "delete", state: "pending" } });
  });

  it("hides a saved delete and shows a saved new event until the server has it", () => {
    const saved = entry({
      kind: "record_event",
      teamId: "home",
      event: goal,
      status: "saved",
      createdEventId: "e9",
    });
    const deleted = entry({ kind: "delete_event", eventId: "e1", status: "saved" });
    const before = applyPending([event("e1")], [saved, deleted]);
    expect(before.map((shown) => [shown.id, shown.sync])).toEqual([["e9", null]]);
    // once the refresh brings e9, it isn't shown twice
    const after = applyPending([event("e9")], [saved, deleted]);
    expect(after.map((shown) => shown.id)).toEqual(["e9"]);
  });

  it("ignores writes for events the server no longer has", () => {
    const shown = applyPending(
      [event("e1")],
      [entry({ kind: "update_event", eventId: "gone", event: goal })],
    );
    expect(shown).toEqual([{ ...event("e1"), sync: null, removed: false }]);
  });
});

describe("lastEvent and canWithdraw", () => {
  it("skips events already being deleted", () => {
    const shown = applyPending(
      [event("e1"), event("e2")],
      [entry({ kind: "delete_event", eventId: "e2" })],
    );
    expect(lastEvent(shown)?.id).toBe("e1");
    expect(lastEvent([])).toBeNull();
  });

  it("allows taking back an entry never sent or refused, not one on its way", () => {
    const base = { key: "k", change: "create" as const, error: null };
    expect(canWithdraw({ ...base, state: "pending", sent: false })).toBe(true);
    expect(canWithdraw({ ...base, state: "failed", sent: true })).toBe(true);
    expect(canWithdraw({ ...base, state: "pending", sent: true })).toBe(false);
  });
});

describe("isReflected", () => {
  const now = Date.parse("2026-12-20T10:00:00.000Z");
  const savedAt = "2026-12-20T09:59:50.000Z";

  it("only applies to saved entries", () => {
    expect(isReflected(entry({ kind: "delete_event", eventId: "e1" }), [], now)).toBe(false);
  });

  it("a new event: once the server lists it", () => {
    const saved = entry({
      kind: "record_event",
      teamId: "home",
      event: goal,
      status: "saved",
      savedAt,
      createdEventId: "e9",
    });
    expect(isReflected(saved, [event("e1")], now)).toBe(false);
    expect(isReflected(saved, [event("e9")], now)).toBe(true);
  });

  it("an update: once the server's event matches; a delete: once it's gone", () => {
    const update = entry({
      kind: "update_event",
      eventId: "e1",
      event: goal,
      status: "saved",
      savedAt,
    });
    expect(isReflected(update, [event("e1")], now)).toBe(false);
    expect(isReflected(update, [event("e1", goal)], now)).toBe(true);
    const remove = entry({ kind: "delete_event", eventId: "e1", status: "saved", savedAt });
    expect(isReflected(remove, [event("e1")], now)).toBe(false);
    expect(isReflected(remove, [], now)).toBe(true);
  });

  it("forgets a saved entry after a minute whatever the server shows", () => {
    const old = entry({
      kind: "delete_event",
      eventId: "e1",
      status: "saved",
      savedAt: "2026-12-20T09:58:00.000Z",
    });
    expect(isReflected(old, [event("e1")], now)).toBe(true);
  });
});

describe("retryDelay", () => {
  it("doubles from 2 s up to 30 s", () => {
    expect([1, 2, 3, 4, 5, 9].map(retryDelay)).toEqual([
      2_000, 4_000, 8_000, 16_000, 30_000, 30_000,
    ]);
    expect(retryDelay(0)).toBe(2_000);
  });
});

describe("saveState", () => {
  const pending = entry({ kind: "delete_event", eventId: "e1" });
  const failed = entry({ kind: "delete_event", eventId: "e2", status: "failed" });
  const saved = entry({ kind: "delete_event", eventId: "e3", status: "saved" });
  const base = { sending: false, directSaving: false, directFailed: false };

  it("is Saved with nothing waiting", () => {
    expect(saveState({ ...base, entries: [saved] })).toEqual({ kind: "saved" });
  });

  it("counts what's waiting", () => {
    expect(saveState({ ...base, entries: [pending, pending, saved] })).toEqual({
      kind: "pending",
      count: 2,
    });
  });

  it("puts a failure ahead of waiting entries, and saving ahead of both", () => {
    expect(saveState({ ...base, entries: [pending, failed] })).toEqual({
      kind: "failed",
      count: 1,
    });
    expect(saveState({ ...base, entries: [pending], directFailed: true })).toEqual({
      kind: "failed",
      count: 1,
    });
    expect(saveState({ ...base, entries: [failed], sending: true })).toEqual({ kind: "saving" });
    expect(saveState({ ...base, entries: [], directSaving: true })).toEqual({ kind: "saving" });
  });
});
