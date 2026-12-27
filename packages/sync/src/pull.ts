// Pull (spec 4.4.6): fetch the caller's rows changed since the cursor, 500 at a time, and store
// them, unless a pending local change of the same row is newer.
import { CURSOR_KEY, PULLED_KEY, syncedTables, type SyncDatabase } from './db';
import { newestPendingChanges } from './outbox';
import { isSyncTable, SYNC_TABLES, type SyncRow } from './tables';
import { timestampMicros } from './timestamps';
import type { PulledRow, SyncTransport } from './transport';

export const PULL_PAGE_SIZE = 500;

export interface PullSummary {
  /** Rows written to the device. */
  stored: number;
  /** Rows passed over because a pending local change of the same row is newer. */
  kept: number;
}

// The server checked these rows when they were written, so a pulled row isn't checked again.
// Only what the engine itself relies on is checked here.
function looksLikeRow(row: Record<string, unknown>): row is Record<string, unknown> & SyncRow {
  return (
    typeof row.id === 'string' &&
    typeof row.user_id === 'string' &&
    typeof row.client_updated_at === 'string'
  );
}

export async function readCursor(db: SyncDatabase): Promise<number> {
  return (await db.meta.get(CURSOR_KEY))?.value ?? 0;
}

export async function writeCursor(db: SyncDatabase, value: number): Promise<void> {
  await db.meta.put({ key: CURSOR_KEY, value });
}

/**
 * Sends every other version's pull back to 0. For a change this version settled in a table that only
 * a newer one knows (this one is back after a rollback): the server may have kept another version
 * of that row, and only the newer one can fetch it.
 */
export async function resetOtherCursors(db: SyncDatabase): Promise<void> {
  await db.meta
    .where('key')
    .startsWith('cursor')
    .and(({ key }) => key !== CURSOR_KEY)
    .delete();
}

/**
 * Whether a first pull has finished on this device (HOME-U-001). Until then an empty list means
 * "not fetched yet", not "none".
 */
export async function hasPulled(db: SyncDatabase): Promise<boolean> {
  return (await db.meta.get(PULLED_KEY)) !== undefined;
}

/**
 * Stores the rows, all but those with a newer pending local change, and counts both. Each table's
 * rows go together, since every other read and write waits meanwhile: with the processor slowed four
 * times, 3,000 of them took 6 seconds one by one, and 0.2 like this.
 */
async function storeRows(
  db: SyncDatabase,
  rows: readonly PulledRow[],
  summary: PullSummary,
): Promise<void> {
  const newestPending = await newestPendingChanges(db);
  const taken: PulledRow[] = [];
  for (const { table, row } of rows) {
    // A table a newer version of the app syncs: skipped here (that version has a cursor of its
    // own, db.ts).
    if (!isSyncTable(table) || !looksLikeRow(row)) continue;
    const pending = newestPending(table, row.id);
    // A server time that doesn't read can't be compared: the local change is kept, and its push
    // settles which version wins.
    const serverAt = timestampMicros(row.client_updated_at);
    if (pending !== null && (serverAt === null || pending > serverAt)) {
      summary.kept += 1;
      continue;
    }
    taken.push({ table, row });
  }
  summary.stored += taken.length;
  for (const table of SYNC_TABLES) {
    // Whole, with any column that only a newer release knows: that release may read this database
    // again. A save here leaves the column out (local-write.ts).
    const own = taken.filter((one) => one.table === table).map(({ row }) => row);
    await db.table(table).bulkPut(own);
  }
}

export async function pullChanges(
  db: SyncDatabase,
  transport: SyncTransport,
): Promise<PullSummary> {
  const summary: PullSummary = { stored: 0, kept: 0 };
  // A first pull is stored whole, once its last page is here: from a part of the pages a screen
  // would show the percentage of a part of the marks (HOME-U-001). A later one, page by page.
  const first = !(await hasPulled(db));
  let cursor = await readCursor(db);
  let covered = cursor;
  const waiting: PulledRow[] = [];
  for (;;) {
    // Throws a TransportError when the server can't be reached: the cursor stays where it was.
    const page = await transport.pull(cursor, PULL_PAGE_SIZE);
    const last = page.rows.length < PULL_PAGE_SIZE || page.maxSeq <= cursor;
    waiting.push(...page.rows);
    cursor = page.maxSeq;
    if (first && !last) continue;

    await db.transaction('rw', [...syncedTables(db), db.outbox, db.meta], async () => {
      await storeRows(db, waiting.splice(0), summary);
      // The cursor only moves forward, and only with the rows it covers.
      if (cursor > covered) await writeCursor(db, cursor);
      if (first) await db.meta.put({ key: PULLED_KEY, value: 1 });
    });
    if (last) return summary;
    covered = cursor;
  }
}
