'use client';
import type { HomeLayout } from '@attendo/db';
import { useSyncExternalStore } from 'react';
import { parseHomeLayout, storedHomeText, subscribeHome } from './home-layout';

/**
 * Which cards Home has, following every change (this page's, the synced row, other tabs).
 * `unknown`: a new device, until its first pull. Null while the page hydrates: the pre-paint script
 * has placed the cards by then.
 */
export function useHomeLayout(): HomeLayout | 'unknown' | null {
  const text = useSyncExternalStore<string | null>(subscribeHome, storedHomeText, () => null);
  return text === null ? null : (parseHomeLayout(text) ?? 'unknown');
}
