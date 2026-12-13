import { systemClock } from '@attendo/core';
import {
  browserEnvironment,
  clearLocalData,
  createRpcTransport,
  createSyncEngine,
  openSyncDatabase,
  prepareSignOut,
  type SignOutCheck,
} from '@attendo/sync';
import { createSupabaseBrowserClient } from '../../lib/supabase/browser';

// Sign-out on this device (spec 4.4.9), through the sync package: a final push and what would be
// lost, then deleting the user's device database. Loaded in a chunk of its own when the student
// signs out, so the Account page stays light.

function deviceEngine(userId: string) {
  const db = openSyncDatabase(userId);
  const engine = createSyncEngine({
    db,
    transport: createRpcTransport(createSupabaseBrowserClient()),
    clock: systemClock,
    environment: browserEnvironment(),
  });
  return { db, engine };
}

/** Tries a final push, then says how many changes signing out now would lose (SYNC-205). */
export async function checkSignOut(userId: string): Promise<SignOutCheck> {
  const { db, engine } = deviceEngine(userId);
  try {
    return await prepareSignOut(engine);
  } finally {
    // The packages/sync rule: stop, wait for a run in progress, then close.
    engine.stop();
    await engine.idle();
    db.close();
  }
}

/** Deletes the user's device database; sync must have stopped in every tab first. */
export async function clearDevice(userId: string): Promise<void> {
  const { db, engine } = deviceEngine(userId);
  await clearLocalData(engine, db);
}
