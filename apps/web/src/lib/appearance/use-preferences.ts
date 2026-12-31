'use client';
import type { Loaded } from '../loading';
import { useDeviceSync } from '../sync/sync-provider';
import { useDeviceData } from '../sync/use-device-data';
import { loadPreferences } from './preferences';
import type { Preferences } from './watch-preferences';

/**
 * The student's preferences, for a screen that changes them: only once they are ready. A change is
 * saved with the whole row, and the later save wins (4.4.4), so one saved before that would start
 * from the defaults and take the student's other settings with it.
 */
export function usePreferences(): Loaded<Preferences> {
  const { userId } = useDeviceSync();
  return useDeviceData(loadPreferences, userId);
}
