'use client';
import { useEffect, useState } from 'react';
import type { Loaded } from '../loading';
import { reportLazily } from '../sentry/report-lazily';
import { followLazily } from './follow-lazily';
import { useDeviceSync } from './sync-provider';

// What a screen shows of the student's data on this device (spec 4.4.4), followed as it changes: a
// save on this page, a pull, or another tab. The store that reads it loads after the page.

/** A store's reader: tells `listener` what `key` names, now and after each change, until its stop. */
export type DeviceReader<T> = (
  userId: string,
  key: string,
  listener: (value: T) => void,
  onError: (error: unknown) => void,
) => () => void;

const LOADING: Loaded<never> = { state: 'loading' };

/**
 * Follows what `key` names (null: nothing yet) with the reader that `load` brings. `load` must be
 * the same function at each render. `known` is asked once, for the first render's key: what another
 * screen has of it already (null: nothing), to show until the first read.
 */
export function useDeviceData<T>(
  load: () => Promise<DeviceReader<T>>,
  key: string | null,
  known?: (key: string) => T | null,
): Loaded<T> {
  const { userId, generation } = useDeviceSync();
  const [seen, setSeen] = useState<{ key: string; data: Loaded<T> } | null>(() => {
    const value = key === null ? null : (known?.(key) ?? null);
    return key === null || value === null ? null : { key, data: { state: 'ready', value } };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    const show = (data: Loaded<T>) => {
      if (live) setSeen({ key, data });
    };
    const fail = (error: unknown) => {
      reportLazily(error);
      show({
        state: 'failed',
        retry() {
          setSeen(null);
          setAttempt((count) => count + 1);
        },
      });
    };
    const stop = followLazily(async () => {
      const read = await load();
      return () =>
        read(
          userId,
          key,
          (value) => {
            show({ state: 'ready', value });
          },
          fail,
        );
    }, fail);
    return () => {
      live = false;
      stop();
    };
  }, [load, userId, key, generation, attempt]);

  // A key just changed to shows loading until its own data arrives.
  return seen !== null && seen.key === key ? seen.data : LOADING;
}
