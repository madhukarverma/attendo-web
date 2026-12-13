import { userPreferencesDefaults } from '@attendo/db';
import { openSyncDatabase, watchRow } from '@attendo/sync';
import type { MotionMode, ThemeChoice } from '@attendo/ui';
import { writeOnDevice } from '../sync/device-write';
import { mirrorPreferences } from './appearance';

// The user's `user_preferences` row on this device (spec 6.1, 4.4): followed, so the stored
// appearance copy matches it after a pull or another tab's change, and saved through the sync
// engine like every personal write (4.4.4). Loaded in a chunk of its own, after the shell.

/** Follows the row into the appearance copy until the returned stop is called. */
export function watchPreferences(userId: string, report: (error: unknown) => void): () => void {
  const db = openSyncDatabase(userId);
  const stop = watchRow(db, 'user_preferences', userId, mirrorPreferences, report);
  return () => {
    stop();
    db.close();
  };
}

export interface PreferenceChange {
  theme?: ThemeChoice;
  motion_mode?: MotionMode;
}

/**
 * Saves a change to the row on this device and queues it; the caller then asks sync to push.
 * The first change starts from the column defaults (6.1, clarification i).
 */
export function savePreferences(userId: string, change: PreferenceChange): Promise<void> {
  return writeOnDevice(userId, async ({ db, engine }) => {
    const stored = await db.user_preferences.get(userId);
    const base = stored?.deleted_at === null ? stored : userPreferencesDefaults();
    await engine.save('user_preferences', {
      ...base,
      ...change,
      id: userId,
      user_id: userId,
      deleted_at: null,
    });
  });
}
