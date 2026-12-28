'use client';
import { useEffect } from 'react';
import { useDeviceSync, useSyncChip } from '../sync/sync-provider';
import { SYNC_TAG, type ToPage } from './messages';

/** What Chrome and Edge alone have, and TypeScript doesn't know. */
interface WithBackgroundSync {
  sync?: { register: (tag: string) => Promise<void> };
}

/**
 * Background Sync (4.4.7): while changes wait for a connection, the browser is asked to tell the
 * service worker as soon as there is one, and the worker asks a page that is open, such as this
 * one, to sync (Stage 2 D4).
 */
export function useBackgroundSync(): void {
  const device = useDeviceSync();
  const waiting = useSyncChip()?.state === 'offline';
  useEffect(() => {
    if (!waiting || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.ready
      .then((registration) => (registration as WithBackgroundSync).sync?.register(SYNC_TAG))
      // A student can switch it off for the site. The page syncs by itself too.
      .catch(() => undefined);
  }, [waiting]);
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const { serviceWorker } = navigator;
    const heard = ({ data }: MessageEvent<Partial<ToPage> | null>) => {
      if (data?.type === 'sync') device.sync();
    };
    serviceWorker.addEventListener('message', heard);
    return () => {
      serviceWorker.removeEventListener('message', heard);
    };
  }, [device]);
}
