import { userPreferencesDefaults, type PreferenceValues } from '@attendo/db';
import { watchRow } from '@attendo/sync';
import type { DeviceReader } from '../sync/device-followers';
import { followDevice } from '../sync/device-read';

// The user's `user_preferences` row on this device (spec 6.1, 4.4), followed (preferences.ts).
// Loaded in a chunk of its own, after the shell, and without the Supabase client:
// device-preferences.ts, which saves the row, needs that, and so does the engine. A slow phone then
// runs the database's code and the client's in two short spells instead of one long one
// (PERF-N-002).

/** What is in force: the live row's, or the defaults of a student without one (6.1, 6.6). */
export type Preferences = PreferenceValues & { deleted_at: null };

/**
 * Tells `listener` the student's preferences, now and after each change, until the returned stop.
 * It says nothing while the device has no row and its first pull hasn't ended: they may have one.
 */
export const watchPreferences: DeviceReader<Preferences> = (userId, _key, listener, onError) =>
  followDevice(
    userId,
    (db) =>
      watchRow(
        db,
        'user_preferences',
        userId,
        (row, pulled) => {
          if (row === undefined && !pulled) return;
          const values = row?.deleted_at === null ? row : userPreferencesDefaults();
          listener({ ...values, deleted_at: null });
        },
        onError,
      ),
    onError,
  );
