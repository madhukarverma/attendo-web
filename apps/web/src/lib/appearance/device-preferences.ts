import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import type { MotionMode, ThemeChoice } from '@attendo/ui';
import { writeOnDevice } from '../sync/device-write';

// Saves the user's `user_preferences` row on this device (spec 6.1) through the sync engine, like
// every personal write (4.4.4). Loaded in a chunk of its own, when a setting changes.

export interface PreferenceChange {
  theme?: ThemeChoice;
  motion_mode?: MotionMode;
  home_layout?: HomeLayout;
}

/**
 * Saves a change to the row on this device and queues it for sync.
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
