import { followTogether } from '../sync/device-followers';
import { mirrorPreferences } from './appearance';
import { mirrorHomeLayout } from './home-layout';

// The user's `user_preferences` row, followed by the app shell and by the screens that change it.

/** One for all, so that all follow the row together. */
export async function loadPreferences() {
  const { watchPreferences } = await import('./watch-preferences');
  return watchPreferences;
}

/**
 * The shell's: the stored copies of the appearance and of Home's cards match the row after a pull
 * or another tab's change. Until the row is known, what the copies say still holds. Returns the
 * stop.
 */
export function followPreferences(userId: string, generation: number): () => void {
  return followTogether(loadPreferences, { userId, generation, key: userId }, (data) => {
    if (data.state !== 'ready') return;
    mirrorPreferences(data.value);
    mirrorHomeLayout(userId, data.value.home_layout);
  });
}
