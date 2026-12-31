import { openSyncDatabase, type SyncDatabase } from '@attendo/sync';
import { holdsSession } from './own-session';

// Reading the student's data on this device (spec 4.4.4: screens show what the device database
// has). The one place that opens it for reading, once the page's student is the signed-in one: a
// screen's store says what to follow, with the watchers of @attendo/sync. Writing is
// device-write.ts. Loaded with the stores, after the page.

interface OpenDatabase {
  db: SyncDatabase;
  opening: boolean;
  opened: Promise<unknown>;
  followers: number;
}

/** By student: opening takes a slow phone a while, so all that a page follows shares one. */
const databases = new Map<string, OpenDatabase>();

function databaseOf(userId: string): OpenDatabase {
  const last = databases.get(userId);
  // One that didn't open, or that another tab's sign-out closed (4.4.9), is of no more use.
  if (last !== undefined && (last.opening || last.db.isOpen())) return last;
  const db = openSyncDatabase(userId);
  const opened = db.open().finally(() => {
    shared.opening = false;
  });
  const shared: OpenDatabase = { db, opening: true, opened, followers: 0 };
  databases.set(userId, shared);
  return shared;
}

/**
 * Opens the student's database, runs `follow` over it, and at the returned stop closes it once
 * nobody else on the page follows it. `onError` hears of a database that can't be opened: its
 * watchers would only wait, since Dexie's liveQuery keeps that to itself.
 */
export function followDevice(
  userId: string,
  follow: (db: SyncDatabase) => () => void,
  onError: (error: unknown) => void,
): () => void {
  if (!holdsSession(userId)) return () => undefined;
  const shared = databaseOf(userId);
  shared.followers += 1;
  let stop: () => void = () => undefined;
  let stopped = false;
  shared.opened
    .then(() => {
      if (!stopped) stop = follow(shared.db);
    })
    .catch((error: unknown) => {
      if (!stopped) onError(error);
    });
  return () => {
    if (stopped) return;
    stopped = true;
    stop();
    shared.followers -= 1;
    if (shared.followers > 0) return;
    if (databases.get(userId) === shared) databases.delete(userId);
    shared.db.close();
  };
}
