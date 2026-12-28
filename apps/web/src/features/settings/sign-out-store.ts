import { clearLocalData, prepareSignOut, UnsyncedError } from '@attendo/sync';
import { forgetPages } from '../../lib/pwa/forget-pages';
import { afterWrites, writeOnDevice } from '../../lib/sync/device-write';
import { closePage } from '../../lib/sync/own-session';
import type { DeviceSync } from '../../lib/sync/sync-provider';

// Signing out on this device (spec 4.4.9), through the sync package: a final push, then deleting
// the user's device database, and the copies of the app's pages. Loaded in a chunk of its own when
// the student signs out, so no page carries it.

/**
 * Deletes the user's device database, once sync has stopped in every tab. In its turn among this
 * page's writes: one before it counts as unsynced, and one after it finds the page closed.
 */
function clearDevice(userId: string, agreed: number): Promise<void> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    await clearLocalData(engine, db, agreed);
    closePage();
  });
}

/**
 * Makes the device forget the user, and resolves to 0; or changes nothing, and resolves to how many
 * changes would be lost (SYNC-205), when that is more than the student has `agreed` to lose.
 */
export async function leaveDevice(device: DeviceSync, agreed: number): Promise<number> {
  // Once the student has decided, nothing is pushed again. On a slow connection this takes long, so
  // what they change meanwhile doesn't wait for it: it is saved, and counted.
  if (agreed === 0) {
    const { unsynced } = await afterWrites(device.userId, ({ engine }) => prepareSignOut(engine));
    if (unsynced > 0) return unsynced;
  }
  try {
    await device.leave(() => clearDevice(device.userId, agreed));
    await forgetPages();
    return 0;
  } catch (error) {
    device.rejoin();
    if (error instanceof UnsyncedError) return error.unsynced;
    throw error;
  }
}
