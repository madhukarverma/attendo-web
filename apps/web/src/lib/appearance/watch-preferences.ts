import { openSyncDatabase, watchRow } from '@attendo/sync';
import { mirrorPreferences } from './appearance';

// The user's `user_preferences` row on this device (spec 6.1, 4.4), followed, so the stored
// appearance copy matches it after a pull or another tab's change. Loaded in a chunk of its own,
// after the shell, and without the Supabase client: device-preferences.ts, which saves the row,
// needs that, and so does the engine. A slow phone then runs the database's code and the client's
// in two short spells instead of one long one (PERF-N-002).

/** Follows the row into the appearance copy until the returned stop is called. */
export function watchPreferences(userId: string, report: (error: unknown) => void): () => void {
  const db = openSyncDatabase(userId);
  const stop = watchRow(db, 'user_preferences', userId, mirrorPreferences, report);
  return () => {
    stop();
    db.close();
  };
}
