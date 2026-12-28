'use client';
import { useEffect, useRef } from 'react';
import { reportLazily } from '../sentry/report-lazily';
import { useDeviceSync } from '../sync/sync-provider';
import { whenIdle } from '../when-idle';

/**
 * Has the app open without a connection from now on (spec 4.8), with the page that is shown: asked
 * for on each page, and again after a sign-out that failed. Not in `next dev`, whose files change
 * all the time.
 */
export function OfflineApp({ pathname }: { pathname: string }) {
  const { userId, generation } = useDeviceSync();
  const reported = useRef(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    return whenIdle(() => {
      import('./open-offline')
        .then(({ openOffline }) => openOffline(userId, pathname))
        .catch((error: unknown) => {
          // The next page tries again. Once is enough to know of it.
          if (!reported.current) reportLazily(error);
          reported.current = true;
        });
    });
  }, [userId, generation, pathname]);
  return null;
}
