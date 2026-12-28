'use client';
import { useEffect, useRef } from 'react';
import { reportLazily } from '../sentry/report-lazily';
import { useDeviceSync } from '../sync/sync-provider';
import { showToast } from '../toasts';
import { whenIdle } from '../when-idle';
import { useBackgroundSync } from './background-sync';

export interface ReleaseCopy {
  /** That there is a new version, */
  ready: string;
  /** and what loads it. */
  reload: string;
  close: string;
}

/**
 * Has the app open without a connection from now on (spec 4.8), with the page that is shown: asked
 * for on each page, and again after a sign-out that failed. Not in `next dev`, whose files change
 * all the time. A new version says so in a toast that stays (clarification o).
 */
export function OfflineApp({ pathname, copy }: { pathname: string; copy: ReleaseCopy }) {
  const { userId, generation } = useDeviceSync();
  const reported = useRef(false);
  useBackgroundSync();
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    const tell = (reload: () => void) => {
      const action = { label: copy.reload, onClick: reload };
      showToast(copy.ready, { action, close: copy.close, slot: 'release' });
    };
    return whenIdle(() => {
      import('./open-offline')
        .then(({ openOffline }) => openOffline(userId, pathname, tell))
        .catch((error: unknown) => {
          // The next page tries again. Once is enough to know of it.
          if (!reported.current) reportLazily(error);
          reported.current = true;
        });
    });
  }, [userId, generation, pathname, copy]);
  return null;
}
