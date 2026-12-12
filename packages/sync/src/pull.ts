// Pull (spec 4.4.6): fetch the caller's rows changed since the cursor, 500 at a time, and store
// them, unless a pending local change of the same row is newer.
import type { SyncDatabase } from './db';
import { newestPendingChange } from './outbox';
import { isSyncTable, type SyncRow } from './tables';
import type { SyncTransport } from './transport';

export const PULL_PAGE_SIZE = 500;

export interface PullSummary {
  /** Rows written to the device. */
  stored: number;
  /** Rows passed over because a pending local change of the same row is newer. */
  kept: number;
}

// The server checked these rows when they were written, so a pulled row is stored as it came.
// Only what the engine itself relies on is checked here.
function looksLikeRow(row: Record<string, unknown>): row is Record<string, unknown> & SyncRow {
  return (
    typeof row.id === 'string' &&
    typeof row.user_id === 'string' &&
    typeof row.client_updated_at === 'string'
  );
}

export async function readCursor(db: SyncDatabase): Promise<number> {
  return (await db.meta.get('cursor'))?.value ?? 0;
}

export async function pullChanges(
  db: SyncDatabase,
  transport: SyncTransport,
): Promise<PullSummary> {
  const summary: PullSummary = { stored: 0, kept: 0 };
  let cursor = await readCursor(db);
  for (;;) {
    // Throws a TransportError when the server can't be reached: the cursor stays where it was.
    const page = await transport.pull(cursor, PULL_PAGE_SIZE);

    await db.transaction('rw', [db.subjects, db.user_preferences, db.outbox, db.meta], async () => {
      for (const { table, row } of page.rows) {
        // A table a newer version of the app syncs: skipped here (db.ts resets the cursor
        // when this version learns the table).
        if (!isSyncTable(table) || !looksLikeRow(row)) continue;
        const pending = await newestPendingChange(db, table, row.id);
        if (pending !== null && pending > Date.parse(row.client_updated_at)) {
          summary.kept += 1;
          continue;
        }
        await db.table(table).put(row);
        summary.stored += 1;
      }
      // The cursor only moves forward, and only with the rows it covers.
      if (page.maxSeq > cursor) await db.meta.put({ key: 'cursor', value: page.maxSeq });
    });

    if (page.rows.length < PULL_PAGE_SIZE || page.maxSeq <= cursor) break;
    cursor = page.maxSeq;
  }
  return summary;
}
