// Push (spec 4.4.5): send the outbox oldest first, 100 at a time, and settle each entry by the
// server's answer. Each entry is sent at most once per call, so a refused one waits for the next
// sync instead of using up its 5 attempts at once.
import type { Clock } from '@attendo/core';
import { ANSWERED, syncedTables, type OutboxEntry, type SyncDatabase } from './db';
import { dropReplacedChanges, nextBatch, pendingEntries } from './outbox';
import { readCursor, resetOtherCursors, writeCursor } from './pull';
import { isSyncTable } from './tables';
import type { SyncTransport } from './transport';

export const PUSH_BATCH_SIZE = 100;
export const MAX_ATTEMPTS = 5;

export interface PushSummary {
  /** Applied or stale: removed from the outbox. A stale one also has the winner pulled again. */
  settled: number;
  /** Refused, kept for another try. */
  rejected: number;
  /** Refused for the fifth time: moved to outbox_dead (SYNC-204). */
  dead: number;
}

/**
 * After a stale answer the server kept a newer version, which this device may already have
 * pulled past while showing its own edit. Unless a later change of the row is still waiting
 * (its push settles the row instead), returns a cursor just before the row's last known
 * `sync_seq` (0 for a row the device never pulled), so the next pull fetches the winner again.
 */
async function cursorToRefetch(
  db: SyncDatabase,
  entry: OutboxEntry & { seq: number },
): Promise<number | null> {
  const waiting = await pendingEntries(db, entry.table, entry.rowId);
  if (waiting.some((later) => (later.seq ?? 0) > entry.seq)) return null;
  const local = (await db.table(entry.table).get(entry.rowId)) as { sync_seq?: number } | undefined;
  const seq = local?.sync_seq;
  return seq === undefined ? 0 : Math.max(seq - 1, 0);
}

export async function pushOutbox(
  db: SyncDatabase,
  transport: SyncTransport,
  clock: Clock,
): Promise<PushSummary> {
  const summary: PushSummary = { settled: 0, rejected: 0, dead: 0 };
  let afterSeq = 0;
  for (;;) {
    const batch = await nextBatch(db, PUSH_BATCH_SIZE, afterSeq);
    if (batch.length === 0) break;
    afterSeq = batch[batch.length - 1]?.seq ?? afterSeq;

    // Marked before the call, so an answer lost on the way (or a tab closed mid-push) is known.
    const seqs = batch.map((entry) => entry.seq);
    await db.outbox.where('seq').anyOf(seqs).modify({ unanswered: true });

    // Throws a TransportError when the server can't be reached: the outbox stays as it was.
    const results = await transport.push(
      batch.map(({ opId, table, op, row }) => ({ opId, table, op, row })),
    );
    const byOpId = new Map(results.map((result) => [result.opId, result]));

    const tables = [db.outbox, db.outbox_dead, db.meta, ...syncedTables(db)];
    await db.transaction('rw', tables, async () => {
      const settled: typeof batch = [];
      let refetchFrom: number | null = null;
      let refetchUnknown = false;
      for (const entry of batch) {
        const result = byOpId.get(entry.opId);
        // No answer for this entry: it stays as it is and goes again next time.
        if (!result) continue;
        if (result.status !== 'rejected') {
          await db.outbox.delete(entry.seq);
          settled.push(entry);
          summary.settled += 1;
          // An "applied" for an entry sent before may be the replay of a stale op, so it is
          // treated the same; a needless pull again costs little.
          if (result.status === 'stale' || entry.unanswered === true || entry.sent === true) {
            if (isSyncTable(entry.table)) {
              const cursor = await cursorToRefetch(db, entry);
              if (cursor !== null) refetchFrom = Math.min(refetchFrom ?? cursor, cursor);
            } else {
              refetchUnknown = true;
            }
          }
          continue;
        }
        const attempts = entry.attempts + 1;
        const code = result.code ?? 'SYNC-203';
        if (attempts >= MAX_ATTEMPTS) {
          await db.outbox.delete(entry.seq);
          await db.outbox_dead.add({
            ...entry,
            attempts,
            code,
            failedAt: clock.now().toISOString(),
          });
          summary.dead += 1;
        } else {
          // A refusal is a definite answer, and sync_push doesn't record refused ops.
          await db.outbox.update(entry.seq, { ...ANSWERED, attempts, code });
          summary.rejected += 1;
        }
      }
      await dropReplacedChanges(db, settled);
      // The cursor moves back only here, and never past where it already is.
      if (refetchFrom !== null && refetchFrom < (await readCursor(db))) {
        await writeCursor(db, refetchFrom);
      }
      if (refetchUnknown) await resetOtherCursors(db);
    });

    if (batch.length < PUSH_BATCH_SIZE) break;
  }
  return summary;
}
