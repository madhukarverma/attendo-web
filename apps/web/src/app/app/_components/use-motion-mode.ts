'use client';
import { resolveMotionMode, type MotionMode } from '@attendo/ui';
import { useSyncExternalStore } from 'react';

// SET-F-030 until Settings saves a choice (TG12): Apple, or None when the device asks for reduced
// motion, following a change live. The server renders Apple; the first client render corrects it.

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(onChange: () => void): () => void {
  const list = window.matchMedia(QUERY);
  list.addEventListener('change', onChange);
  return () => {
    list.removeEventListener('change', onChange);
  };
}

export function useMotionMode(choice: MotionMode | null = null): MotionMode {
  const reduced = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
  return resolveMotionMode(choice, reduced);
}
