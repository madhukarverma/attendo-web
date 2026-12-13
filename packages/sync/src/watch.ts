// Reading a row as it changes (spec 4.4.4: the UI reads Dexie, so a change shows at once). A
// screen that must follow one row, such as the user's preferences (SET-F-010), watches it here:
// the listener gets the row now and again after every change to it, from this tab's writes, a
// pull, or another tab of the same browser (Dexie's liveQuery). Reading only: writes still go
// through the engine's save() and remove().
import { liveQuery } from 'dexie';
import type { SyncDatabase } from './db';
import type { SyncRows, SyncTable } from './tables';

/**
 * Calls `listener` with the row (undefined while the device has none) now and after each change,
 * and `onError` if a read fails. Returns the stop.
 */
export function watchRow<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  id: string,
  listener: (row: SyncRows[T] | undefined) => void,
  onError: (error: unknown) => void,
): () => void {
  // Async, so a read that throws at once (a closed database) also reaches onError.
  const subscription = liveQuery(
    async () => (await db.table(table).get(id)) as SyncRows[T] | undefined,
  ).subscribe({ next: listener, error: onError });
  return () => {
    subscription.unsubscribe();
  };
}
