'use client';
import { useSyncExternalStore } from 'react';

const nothingToFollow = () => () => undefined;

/**
 * What only the browser knows, such as what this tab has stored: `atFirst` in the page's HTML and
 * in its first drawing in the browser, which React compares with it, then what `read` finds. `read`
 * runs each time the component draws, and nothing else brings a new value.
 */
export function useInBrowser<Value>(read: () => Value, atFirst: Value): Value {
  return useSyncExternalStore(nothingToFollow, read, () => atFirst);
}
