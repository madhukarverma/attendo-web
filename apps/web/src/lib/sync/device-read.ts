import { openSyncDatabase, type SyncDatabase } from '@attendo/sync';
import { holdsSession } from './own-session';

// Reading the student's data on this device (spec 4.4.4: screens show what the device database
// has). The one place that opens it for reading, once the page's student is the signed-in one: a
// screen's store says what to follow, with the watchers of @attendo/sync. Writing is
// device-write.ts. Loaded with the stores, after the page.

/** Opens the student's database, runs `follow` over it, and closes it at the returned stop. */
export function followDevice(userId: string, follow: (db: SyncDatabase) => () => void): () => void {
  if (!holdsSession(userId)) return () => undefined;
  const db = openSyncDatabase(userId);
  const stop = follow(db);
  return () => {
    stop();
    db.close();
  };
}
