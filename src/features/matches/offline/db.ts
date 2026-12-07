import Dexie, { type EntityTable } from "dexie";

import type { QueueEntry } from "./operations";

// The console's queue on the device (teckstack.md 6.2; step 3.5): IndexedDB through Dexie, so
// queued event writes survive a refresh, a closed tab or a dropped signal. One table, keyed by
// the operation key. Only this browser profile can see it.

export const QUEUE_DB_NAME = "legacy-console";

type QueueDatabase = Dexie & { operations: EntityTable<QueueEntry, "key"> };

let database: QueueDatabase | null = null;

/** The queue database, opened on first use (browser only). */
export function queueDb(): QueueDatabase {
  if (!database) {
    database = new Dexie(QUEUE_DB_NAME) as QueueDatabase;
    database.version(1).stores({ operations: "key, matchId, status, createdAt" });
  }
  return database;
}
