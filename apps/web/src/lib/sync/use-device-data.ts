'use client';
import { useEffect, useState } from 'react';
import { reportLazily } from '../sentry/report-lazily';
import { followLazily } from './follow-lazily';
import { useDeviceSync } from './sync-provider';

// What a screen shows of the student's data on this device (spec 4.4.4), followed as it changes: a
// save on this page, a pull, or another tab. The store that reads it loads after the page.

export type DeviceData<T> =
  | { state: 'loading' }
  | { state: 'ready'; value: T }
  /** Reported already. `retry` asks again, for the note's "Try again" (9.12). */
  | { state: 'failed'; retry: () => void };

/** A store's reader: tells `listener` what `key` names, now and after each change, until its stop. */
export type DeviceReader<T> = (
  userId: string,
  key: string,
  listener: (value: T) => void,
  onError: (error: unknown) => void,
) => () => void;

const LOADING: DeviceData<never> = { state: 'loading' };

/**
 * Follows what `key` names (null: nothing yet) with the reader that `load` brings. `load` must be
 * the same function at each render.
 */
export function useDeviceData<T>(
  load: () => Promise<DeviceReader<T>>,
  key: string | null,
): DeviceData<T> {
  const { userId, generation } = useDeviceSync();
  const [seen, setSeen] = useState<{ key: string; data: DeviceData<T> } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    const show = (data: DeviceData<T>) => {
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
