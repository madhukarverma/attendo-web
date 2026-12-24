// Local writes (spec 4.4.4): validate, write the row with the device's time, and queue the change,
// in one Dexie transaction. The UI reads Dexie, so it shows the change at once; the engine pushes
// it 2 seconds later.
import { newId, type Clock } from '@attendo/core';
import type { OutboxOp, SyncDatabase } from './db';
import { isColumn, ROW_SCHEMAS, type SyncRows, type SyncTable } from './tables';

/** A row as a screen hands it over: the device sets the time itself. */
export type RowInput<T extends SyncTable> = Omit<SyncRows[T], 'client_updated_at'>;

// Columns only the server sets. A screen may hand over a row without them; the stored ones are
// kept, so the device still knows the row's last `sync_seq` (push.ts relies on it after a stale
// answer).
const SERVER_COLUMNS = ['sync_seq', 'updated_at', 'created_at'] as const;

/**
 * Builds the row from the stored one (or null to write nothing), keeps the server's columns,
 * leaves out the stored ones that only a newer release knows, validates it and queues the change,
 * all in one transaction.
 */
async function write<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  id: string,
  op: OutboxOp,
  clock: Clock,
  build: (stored: SyncRows[T] | undefined) => SyncRows[T] | null,
): Promise<SyncRows[T] | null> {
  return db.transaction('rw', db.table(table), db.outbox, async () => {
    const stored = (await db.table(table).get(id)) as SyncRows[T] | undefined;
    const built = build(stored);
    if (!built) return null;
    const isForeign = (name: string) => !isColumn(table, name) && name in (stored ?? {});
    const row: Record<string, unknown> = Object.fromEntries(
      Object.entries(built).filter(([name]) => !isForeign(name)),
    );
    for (const key of SERVER_COLUMNS) {
      if (row[key] === undefined && stored?.[key] !== undefined) row[key] = stored[key];
    }
    // Throws a ZodError on a value the database would refuse (SEC-S-007); the transaction is
    // aborted and nothing is written then.
    const parsed = ROW_SCHEMAS[table].parse(row) as SyncRows[T];
    await db.table(table).put(parsed);
    await db.outbox.add({
      opId: newId(clock),
      table,
      rowId: parsed.id,
      op,
      row: parsed,
      createdAt: clock.now().toISOString(),
      attempts: 0,
    });
    return parsed;
  });
}

/** Saves a new or changed row (4.4.4). */
export async function saveRow<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  row: RowInput<T>,
  clock: Clock,
): Promise<SyncRows[T]> {
  const saved = await write(db, table, row.id, 'upsert', clock, () => {
    return { ...row, client_updated_at: clock.now().toISOString() } as SyncRows[T];
  });
  // The builder above never returns null.
  return saved as SyncRows[T];
}

/**
 * Deletes a row softly (4.4.2): it stays in Dexie with `deleted_at` set, so screens hide it and
 * the delete syncs. Returns null when the device has no such row.
 */
export function deleteRow<T extends SyncTable>(
  db: SyncDatabase,
  table: T,
  id: string,
  clock: Clock,
): Promise<SyncRows[T] | null> {
  return write(db, table, id, 'delete', clock, (stored) => {
    if (!stored) return null;
    const now = clock.now().toISOString();
    return { ...stored, deleted_at: now, client_updated_at: now };
  });
}
