import { openSyncDatabase, type SyncDatabase } from '@attendo/sync';
import { holdsSession } from './own-session';

// Reading the student's data on this device (spec 4.4.4: screens show what the device database
// has). The one place that opens it for reading, once the page's student is the signed-in one: a
// screen's store says what to follow, with the watchers of @attendo/sync. Writing is
// device-write.ts. Loaded with the stores, after the page.

/**
 * Opens the student's database, runs `follow` over it, and closes it at the returned stop. `onError`
 * hears of a database that can't be opened: its watchers would only wait, since Dexie's liveQuery
 * keeps that to itself.
 */
export function followDevice(
  userId: string,
  follow: (db: SyncDatabase) => () => void,
  onError: (error: unknown) => void,
): () => void {
  if (!holdsSession(userId)) return () => undefined;
  const db = openSyncDatabase(userId);
  let stop: () => void = () => undefined;
  let stopped = false;
  db.open()
    .then(() => {
      if (!stopped) stop = follow(db);
    })
    .catch((error: unknown) => {
      if (!stopped) onError(error);
    });
  return () => {
    stopped = true;
    stop();
    db.close();
  };
}
