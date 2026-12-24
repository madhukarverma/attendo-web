'use client';
import { useEffect, useState } from 'react';
import type { Loaded } from './loading';
import { reportLazily } from './sentry/report-lazily';

const LOADING: Loaded<never> = { state: 'loading' };

/**
 * A part of a screen that is a chunk of its own (PERF-N-007): loaded when it is first wanted, and
 * kept from then on. `load` must be the same function at each render.
 */
export function usePart<T>(load: () => Promise<T>, wanted: boolean): Loaded<T> {
  const [part, setPart] = useState<Loaded<T>>(LOADING);
  // Wanted again later, it may well arrive.
  if (!wanted && part.state === 'failed') setPart(LOADING);
  const missing = wanted && part.state === 'loading';

  useEffect(() => {
    if (!missing) return;
    load().then(
      (value) => {
        setPart({ state: 'ready', value });
      },
      (error: unknown) => {
        reportLazily(error);
        setPart({
          state: 'failed',
          retry() {
            setPart(LOADING);
          },
        });
      },
    );
  }, [load, missing]);

  return part;
}
