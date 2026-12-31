import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import { watchRow, type SyncRows } from '@attendo/sync';
import { followDevice } from '../sync/device-read';
import { mirrorPreferences } from './appearance';
import { mirrorHomeLayout } from './home-layout';

// The user's `user_preferences` row on this device (spec 6.1, 4.4), followed, so the stored
// copies of their appearance and of Home's cards match it after a pull or another tab's change.
// Loaded in a chunk of its own, after the shell, and without the Supabase client:
// device-preferences.ts, which saves the row, needs that, and so does the engine. A slow phone then
// runs the database's code and the client's in two short spells instead of one long one
// (PERF-N-002).

/**
 * Which cards Home has (HOME-F-002): 6.6's until the student has chosen. Null while this device may
 * not have heard of that yet, since its first pull hasn't ended: what the copy says still holds.
 */
function homeLayout(
  row: SyncRows['user_preferences'] | undefined,
  pulled: boolean,
): HomeLayout | null {
  if (row?.deleted_at === null) return row.home_layout;
  return pulled ? userPreferencesDefaults().home_layout : null;
}

/** Follows the row into both copies until the returned stop is called. */
export function watchPreferences(userId: string, report: (error: unknown) => void): () => void {
  return followDevice(
    userId,
    (db) =>
      watchRow(
        db,
        'user_preferences',
        userId,
        (row, pulled) => {
          mirrorPreferences(row);
          const layout = homeLayout(row, pulled);
          if (layout !== null) mirrorHomeLayout(layout);
        },
        report,
      ),
    report,
  );
}
