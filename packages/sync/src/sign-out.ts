// Sign-out (spec 4.4.9): one last push, a warning if changes are still waiting (SYNC-205), then
// the device forgets that user's data, and never more of it than the student has agreed to lose.
// The app clears its query cache alongside.
import type { SyncDatabase } from './db';
import type { SyncEngine } from './engine';

export interface SignOutCheck {
  /** Changes still on this device only: waiting or refused. */
  unsynced: number;
  /** SYNC-205 "You have changes that haven't synced yet. Sign out anyway?" */
  warning: 'SYNC-205' | null;
}

/** More changes wait on this device than the student has agreed to lose: nothing was deleted. */
export class UnsyncedError extends Error {
  readonly unsynced: number;

  constructor(unsynced: number) {
    super(`${String(unsynced)} changes are on this device only`);
    this.name = 'UnsyncedError';
    this.unsynced = unsynced;
  }
}

async function countUnsynced(engine: SyncEngine): Promise<number> {
  const { pending, dead } = await engine.snapshot();
  return pending + dead;
}

/** Tries a final push, then reports what would be lost by signing out now. */
export async function prepareSignOut(engine: SyncEngine): Promise<SignOutCheck> {
  await engine.push();
  const unsynced = await countUnsynced(engine);
  return { unsynced, warning: unsynced > 0 ? 'SYNC-205' : null };
}

/**
 * Stops the engine, waits for a run already going, and deletes the user's database. A change may
 * have been saved since the student was asked, or since there was nothing to ask: with more than
 * they have `agreed` to lose, it rejects with an UnsyncedError instead.
 */
export async function clearLocalData(
  engine: SyncEngine,
  db: SyncDatabase,
  agreed: number,
): Promise<void> {
  engine.stop();
  // A run that failed must not keep the user's data on the device; its error reached the code
  // that started it.
  await engine.idle().catch(() => undefined);
  const unsynced = await countUnsynced(engine);
  if (unsynced > agreed) throw new UnsyncedError(unsynced);
  db.close();
  await db.delete();
}
