// What release 0.1.1 does with the device database (packages/sync at tag v0.1.1), cut down to one
// push and one pull. A tab opened before an update keeps running it beside the new version, and a
// rollback brings it back. Not exported from the package.
import { Dexie } from 'dexie';
import type { MetaEntry, OutboxEntry } from '../db';
import { PULL_PAGE_SIZE } from '../pull';
import type { SyncTransport } from '../transport';

const TABLES = ['subjects', 'user_preferences'];

export function openRelease011(name: string): Dexie {
  const db = new Dexie(name);
  db.version(1).stores({
    subjects: 'id, term_id, sync_seq',
    user_preferences: 'id',
    outbox: '++seq, &opId, [table+rowId]',
    outbox_dead: 'seq, &opId',
    meta: 'key',
  });
  return db;
}

/** Push, then pull. It skips the rows of a table it doesn't know, and moves its cursor past them. */
export async function syncRelease011(db: Dexie, transport: SyncTransport): Promise<void> {
  const outbox = db.table<OutboxEntry, number>('outbox');
  const meta = db.table<MetaEntry, string>('meta');
  const entries = await outbox.orderBy('seq').toArray();
  const results = await transport.push(
    entries.map(({ opId, table, op, row }) => ({ opId, table, op, row })),
  );
  const settled = results.filter(({ status }) => status !== 'rejected').map(({ opId }) => opId);
  await outbox.where('opId').anyOf(settled).delete();

  const cursor = (await meta.get('cursor'))?.value ?? 0;
  const page = await transport.pull(cursor, PULL_PAGE_SIZE);
  for (const { table, row } of page.rows) {
    if (TABLES.includes(table)) await db.table(table).put(row);
  }
  await meta.put({ key: 'cursor', value: page.maxSeq });
}
