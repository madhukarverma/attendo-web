import { clearLocalData, prepareSignOut, type SignOutCheck } from '@attendo/sync';
import { openDevice, writeOnDevice } from '../../lib/sync/device-write';

// Sign-out on this device (spec 4.4.9), through the sync package: a final push and what would be
// lost, then deleting the user's device database. Loaded in a chunk of its own when the student
// signs out, so the Account page stays light.

/** Tries a final push, then says how many changes signing out now would lose (SYNC-205). */
export function checkSignOut(userId: string): Promise<SignOutCheck> {
  // After any write still queued on this page, so the push takes it along.
  return writeOnDevice(userId, ({ engine }) => prepareSignOut(engine));
}

/** Deletes the user's device database; sync must have stopped in every tab first. */
export async function clearDevice(userId: string): Promise<void> {
  const { db, engine } = openDevice(userId);
  await clearLocalData(engine, db);
}
