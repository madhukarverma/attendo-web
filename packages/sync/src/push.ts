// Push (spec 4.4.5): send the outbox oldest first, 100 at a time, and settle each entry by the
// server's answer. Each entry is sent at most once per call, so a refused one waits for the next
// sync instead of using up its 5 attempts at once.
import type { Clock } from '@attendo/core';
import type { SyncDatabase } from './db';
import { nextBatch } from './outbox';
import type { SyncTransport } from './transport';

export const PUSH_BATCH_SIZE = 100;
export const MAX_ATTEMPTS = 5;

export interface PushSummary {
  /** Applied or stale: removed from the outbox. */
  settled: number;
  /** Refused, kept for another try. */
  rejected: number;
  /** Refused for the fifth time: moved to outbox_dead (SYNC-204). */
  dead: number;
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

    // Throws a TransportError when the server can't be reached: the outbox stays as it was.
    const results = await transport.push(
      batch.map(({ opId, table, op, row }) => ({ opId, table, op, row })),
    );
    const byOpId = new Map(results.map((result) => [result.opId, result]));

    await db.transaction('rw', db.outbox, db.outbox_dead, async () => {
      for (const entry of batch) {
        const result = byOpId.get(entry.opId);
        // No answer for this entry: it stays as it is and goes again next time.
        if (!result) continue;
        if (result.status !== 'rejected') {
          await db.outbox.delete(entry.seq);
          summary.settled += 1;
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
          await db.outbox.update(entry.seq, { attempts, code });
          summary.rejected += 1;
        }
      }
    });

    if (batch.length < PUSH_BATCH_SIZE) break;
  }
  return summary;
}
