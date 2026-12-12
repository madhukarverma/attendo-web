// Sign-out (spec 4.4.9): one last push, a warning if changes are still waiting (SYNC-205), then
// the device forgets that user's data. The app clears its query cache alongside.
import type { SyncDatabase } from './db';
import type { SyncEngine } from './engine';

export interface SignOutCheck {
  /** Changes still on this device only: waiting or refused. */
  unsynced: number;
  /** SYNC-205 "You have changes that haven't synced yet. Sign out anyway?" */
  warning: 'SYNC-205' | null;
}

/** Tries a final push, then reports what would be lost by signing out now. */
export async function prepareSignOut(engine: SyncEngine): Promise<SignOutCheck> {
  await engine.push();
  const { pending, dead } = await engine.snapshot();
  const unsynced = pending + dead;
  return { unsynced, warning: unsynced > 0 ? 'SYNC-205' : null };
}

/** Stops the engine, waits for a run already going, and deletes the user's database. */
export async function clearLocalData(engine: SyncEngine, db: SyncDatabase): Promise<void> {
  engine.stop();
  // A run that failed must not keep the user's data on the device; its error reached the code
  // that started it.
  await engine.idle().catch(() => undefined);
  db.close();
  await db.delete();
}
