import { systemClock } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  type SyncDatabase,
  type SyncEngine,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../supabase/browser';

// A screen's write to the device database (spec 4.4.4), such as a preference (SET-F-010) or a
// subject (ONB-F-006): through an engine of its own, which validates the row and queues the
// change, then stops at once, which also drops its push timer: the tab running sync pushes, when
// the screen asks it to (useDeviceSync().sync). One write at a time on this page: each reads what
// the one before it wrote, so two quick changes both stick. Loaded with the screens that write.

export interface DeviceWriter {
  db: SyncDatabase;
  engine: SyncEngine;
}

let queue: Promise<unknown> = Promise.resolve();

/** Runs `task` with the user's database and an engine, after the writes queued before it. */
export function writeOnDevice<T>(
  userId: string,
  task: (writer: DeviceWriter) => Promise<T>,
): Promise<T> {
  const next = queue.then(() => writeNow(userId, task));
  queue = next.catch(() => undefined);
  return next;
}

async function writeNow<T>(userId: string, task: (writer: DeviceWriter) => Promise<T>): Promise<T> {
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient()),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  try {
    return await task({ db, engine });
  } finally {
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  }
}
