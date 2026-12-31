import { systemClock } from '@attendo/core';
import {
  browserEnvironment,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  type SyncDatabase,
  type SyncEngine,
  type TransportCode,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../supabase/browser';
import { sessionUserId } from '../supabase/session-user';
import { deviceChanged } from './device-changes';
import { holdsSession } from './own-session';

// The user's device database with a sync engine over it (spec 4.4): sync_push and sync_pull
// through the browser client with the user's session (4.6). openDevice is the one place they are
// built, for the leading tab's engine (engine-runner.ts), sign-out and every write; closeDevice
// ends one. A screen's write (4.4.4), such as a preference (SET-F-010) or a subject (ONB-F-006),
// goes through writeOnDevice: an engine of its own, which validates the row and queues the change,
// then stops at once, which also drops its push timer: the page's sync hears of the change
// (device-changes.ts) and pushes it 2 seconds after the last one, unless the write pushes itself
// (onboarding's step 3, the sign-out check). One write at a time on this page: each reads what the
// one before it wrote, so two quick changes both stick. Loaded with the screens that write and
// with the leading tab's engine.

export interface DeviceWriter {
  db: SyncDatabase;
  engine: SyncEngine;
}

/** The user's device database and an engine over it, not started; refused on a page that leaves. */
export function openDevice(userId: string): DeviceWriter {
  if (!holdsSession(userId)) throw new Error("This page isn't the signed-in student's.");
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient(), { userId, sessionUserId }),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  return { db, engine };
}

/** The packages/sync rule: stop, wait for a run in progress, then close. */
export async function closeDevice({ db, engine }: DeviceWriter): Promise<void> {
  engine.stop();
  try {
    await engine.idle();
  } finally {
    db.close();
  }
}

let queue: Promise<unknown> = Promise.resolve();

type Task<T> = (writer: DeviceWriter) => Promise<T>;

/** Runs `task` with the user's database and an engine, after the writes queued before it. */
export function writeOnDevice<T>(userId: string, task: Task<T>): Promise<T> {
  const next = afterWrites(userId, task);
  queue = next.catch(() => undefined);
  return next;
}

/** The same for a task that waits for the server: the writes queued after it don't wait for it. */
export function afterWrites<T>(userId: string, task: Task<T>): Promise<T> {
  return queue.then(() => writeNow(userId, task));
}

/**
 * Push, then pull, now, and wait for it: null once this device has all that the server has, else
 * why it couldn't get it.
 */
export function syncNow(userId: string): Promise<TransportCode | null> {
  return afterWrites(userId, async ({ engine }) => {
    await engine.sync();
    return (await engine.snapshot()).lastError;
  });
}

async function writeNow<T>(userId: string, task: Task<T>): Promise<T> {
  const device = openDevice(userId);
  try {
    return await task(device);
  } finally {
    // Also after a task that failed: it may have saved some of its rows.
    deviceChanged();
    await closeDevice(device);
  }
}
