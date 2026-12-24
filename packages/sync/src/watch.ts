// Reading rows as they change (spec 4.4.4: the UI reads Dexie, so a change shows at once). A
// screen that must follow one row, such as the user's preferences (SET-F-010), or a list, such as
// a term's subjects (ONB-F-006) or their marks, watches it here: the listener gets the rows now and
// again after every change to them, from this tab's writes, a pull, or another tab of the same
// browser (Dexie's liveQuery). Reading only: writes still go through the engine's save() and
// remove().
import { liveQuery } from 'dexie';
import type { SyncDatabase } from './db';
import { hasPulled } from './pull';
import type { SyncRows, SyncTable } from './tables';

function follow<T>(
  read: () => Promise<T>,
  listener: (value: T) => void,
  onError: (error: unknown) => void,
): () => void {
  const subscription = liveQuery(read).subscribe({ next: listener, error: onError });
  return () => {
    subscription.unsubscribe();
  };
}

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
  return follow(
    async () => (await db.table(table).get(id)) as SyncRows[T] | undefined,
    listener,
    onError,
  );
}

/**
 * Calls `listener` with whether a first pull has finished on this device (HOME-U-001), now and
 * once it has, and `onError` if a read fails. Returns the stop.
 */
export function watchPulled(
  db: SyncDatabase,
  listener: (pulled: boolean) => void,
  onError: (error: unknown) => void,
): () => void {
  return follow(() => hasPulled(db), listener, onError);
}

/**
 * The device's indexes a list can be watched by (db.ts), table by table. A table without one
 * can't be watched as a list; adding an index is a new Dexie version.
 */
interface WatchIndexes {
  subjects: 'term_id';
  attendance_marks: 'date' | 'subject_id';
  user_preferences: never;
}

/**
 * Calls `listener` with the rows whose `field` is one of `values`, soft-deleted ones left out, now
 * and after each change; `onError` if a read fails. Returns the stop. Rows of one value come in
 * the order of their IDs: subjects (UUID v7) in the order they were made, marks (v5) in none.
 */
export function watchRows<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  field: WatchIndexes[T],
  values: readonly string[],
  listener: (rows: SyncRows[T][]) => void,
  onError: (error: unknown) => void,
): () => void {
  return follow(
    async () => {
      const rows = (await db.table(table).where(field).anyOf(values).toArray()) as SyncRows[T][];
      return rows.filter((row) => row.deleted_at === null);
    },
    listener,
    onError,
  );
}
