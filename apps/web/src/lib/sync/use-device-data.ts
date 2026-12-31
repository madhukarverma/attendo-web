'use client';
import { useEffect, useState } from 'react';
import type { Loaded } from '../loading';
import { followedSoFar, followTogether, type LoadReader } from './device-followers';
import { useDeviceSync } from './sync-provider';

// What a screen shows of the student's data on this device (spec 4.4.4), followed as it changes: a
// save on this page, a pull, or another tab. The store that reads it loads after the page.

export type { DeviceReader } from './device-followers';

const LOADING: Loaded<never> = { state: 'loading' };

/**
 * Follows what `key` names (null: nothing yet) with the reader that `load` brings. `load` must be
 * the same function at each render, and the same for all who follow the same. `known` is asked
 * once, for the first render's key: what another screen has of it already (null: nothing), to show
 * until the first read.
 */
export function useDeviceData<T>(
  load: LoadReader<T>,
  key: string | null,
  known?: (key: string) => T | null,
): Loaded<T> {
  const { userId, generation } = useDeviceSync();
  const [seen, setSeen] = useState<{ key: string; data: Loaded<T> } | null>(() => {
    if (key === null) return null;
    const data = followedSoFar(load, { userId, generation, key });
    if (data.state !== 'loading') return { key, data };
    const value = known?.(key) ?? null;
    return value === null ? null : { key, data: { state: 'ready', value } };
  });

  useEffect(() => {
    if (key === null) return;
    return followTogether(load, { userId, generation, key }, (data) => {
      setSeen((last) => (last?.key === key && last.data === data ? last : { key, data }));
    });
  }, [load, userId, key, generation]);

  // A key just changed to shows loading until its own data arrives.
  return seen !== null && seen.key === key ? seen.data : LOADING;
}
