// The outbox (spec 4.4.4 and 4.4.5): local changes in the order they were made, until the server
// has them.
import { ANSWERED, type DeadEntry, type OutboxEntry, type SyncDatabase } from './db';
import { timestampMicros } from './timestamps';

/** Up to `limit` entries, oldest first, after the entry `afterSeq` (4.4.5 step 1). */
export async function nextBatch(
  db: SyncDatabase,
  limit: number,
  afterSeq = 0,
): Promise<(OutboxEntry & { seq: number })[]> {
  const entries = await db.outbox.where('seq').above(afterSeq).limit(limit).toArray();
  return entries.filter((entry): entry is OutboxEntry & { seq: number } => entry.seq !== undefined);
}

export interface OutboxCounts {
  pending: number;
  dead: number;
}

export async function outboxCounts(db: SyncDatabase): Promise<OutboxCounts> {
  const [pending, dead] = await Promise.all([db.outbox.count(), db.outbox_dead.count()]);
  return { pending, dead };
}

/** The pending entries of one row, oldest first. */
export function pendingEntries(
  db: SyncDatabase,
  table: OutboxEntry['table'],
  rowId: string,
): Promise<OutboxEntry[]> {
  return db.outbox.where('[table+rowId]').equals([table, rowId]).sortBy('seq');
}

/** A row's name among those of every table. */
const rowKey = (table: string, rowId: string) => `${table}|${rowId}`;

/** Gives the newest pending `client_updated_at` of a row, in epoch microseconds, or null. */
export async function newestPendingChanges(
  db: SyncDatabase,
): Promise<(table: string, rowId: string) => number | null> {
  const newest = new Map<string, number>();
  for (const { table, rowId, row } of await db.outbox.toArray()) {
    const key = rowKey(table, rowId);
    // A local write's stamp passed the schema, so it always reads.
    const at = timestampMicros(row.client_updated_at);
    if (at !== null && at > (newest.get(key) ?? 0)) newest.set(key, at);
  }
  return (table, rowId) => newest.get(rowKey(table, rowId)) ?? null;
}

/**
 * Forgets the changes that a newer one has replaced: once the server has settled a change, what it
 * refused of the older ones of the same row no longer matters, whether they still wait or are
 * dead letters. So clearing a mark that the server won't take leaves nothing behind.
 */
export async function dropReplacedChanges(
  db: SyncDatabase,
  settled: readonly (OutboxEntry & { seq: number })[],
): Promise<void> {
  const keyOf = ({ table, rowId }: OutboxEntry) => rowKey(table, rowId);
  // Oldest first, so the newest settled change of a row stays in the map.
  const newest = new Map(settled.map((entry) => [keyOf(entry), entry.seq]));
  const isReplaced = (entry: OutboxEntry) =>
    entry.seq !== undefined && entry.seq < (newest.get(keyOf(entry)) ?? 0);
  const rows = settled.map(({ table, rowId }) => [table, rowId]);
  await db.outbox.where('[table+rowId]').anyOf(rows).filter(isReplaced).delete();
  await db.outbox_dead.where('[table+rowId]').anyOf(rows).filter(isReplaced).delete();
}

/** "Retry" on the SYNC-204 banner: dead entries go back to the outbox with a fresh count. */
export async function retryDeadEntries(db: SyncDatabase): Promise<number> {
  return db.transaction('rw', db.outbox, db.outbox_dead, async () => {
    const dead: DeadEntry[] = await db.outbox_dead.orderBy('seq').toArray();
    for (const { failedAt: _failedAt, code: _code, ...entry } of dead) {
      await db.outbox.add({ ...entry, ...ANSWERED, attempts: 0 });
    }
    await db.outbox_dead.clear();
    return dead.length;
  });
}
