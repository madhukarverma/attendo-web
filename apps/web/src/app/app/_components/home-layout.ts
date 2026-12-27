import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import { watchRow } from '@attendo/sync';
import { followDevice } from '../../../lib/sync/device-read';
import type { DeviceReader } from '../../../lib/sync/use-device-data';

/** Follows which cards the student has on Home, and in what order (spec 6.6), from their
 * preferences on this device. Loaded after the page. */
export const watchHomeLayout: DeviceReader<HomeLayout> = (userId, key, listener, onError) =>
  followDevice(
    userId,
    (db) =>
      watchRow(
        db,
        'user_preferences',
        key,
        (row) => {
          listener((row?.deleted_at === null ? row : userPreferencesDefaults()).home_layout);
        },
        onError,
      ),
    onError,
  );
