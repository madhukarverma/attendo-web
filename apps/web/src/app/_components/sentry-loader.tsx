'use client';

import { useEffect } from 'react';
import { whenIdle } from '../../lib/when-idle';

// OPS-N-001 within PERF-N-003: starts browser error reporting after the page has loaded and the
// browser is idle, so Sentry's SDK never counts as first-load JavaScript (ADR-0027).
export function SentryLoader() {
  useEffect(
    () =>
      whenIdle(() => {
        // A failed chunk load (offline, a deploy in between) only means no reporting this visit.
        import('../../lib/sentry/client')
          .then(({ initBrowserSentry }) => {
            initBrowserSentry();
          })
          .catch(() => undefined);
      }),
    [],
  );
  return null;
}
