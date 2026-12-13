'use client';
import { useSyncExternalStore } from 'react';
import {
  parseAppearance,
  storedAppearanceText,
  subscribeAppearance,
  type Appearance,
} from './appearance';

/**
 * This device's appearance, following every change (this tab's choices, the synced row, other
 * tabs), or null while the page hydrates: the server can't know it, and the pre-paint script
 * has already set it on <html> by then.
 */
export function useAppearance(): Appearance | null {
  const text = useSyncExternalStore<string | null>(
    subscribeAppearance,
    storedAppearanceText,
    () => null,
  );
  return text === null ? null : parseAppearance(text);
}
