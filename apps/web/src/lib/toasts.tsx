'use client';
import type { ToastOptions } from '@attendo/ui/components/toast';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { reportLazily } from './sentry/report-lazily';

// Toasts (spec 9.6) for any screen of the app. The shell holds their place (<Toasts>); the kit's
// Toaster, with sonner, loads when a screen first has a use for it, so it is in no first load.

type Kit = typeof import('@attendo/ui/components/toast');

let kit: Kit | null = null;
let arrived: () => void = () => undefined;

/** Does this with the kit, loaded if need be. Sonner keeps a toast until its Toaster is there. */
async function withKit(call: (kit: Kit) => void): Promise<void> {
  try {
    kit = await import('@attendo/ui/components/toast');
  } catch (error) {
    reportLazily(error);
    return;
  }
  arrived();
  call(kit);
}

/** Shows a toast that belongs to no screen: it stays when the student goes to another one. */
export function showToast(message: string, options: ToastOptions): void {
  void withKit((loaded) => {
    loaded.showToast(message, options);
  });
}

/**
 * Shows a screen's toasts, one at a time: a new one takes the place of the one before without
 * moving (MOT-U-002). They go when the student leaves the screen, and so does what they offer.
 */
export function useToast(slot: string): (message: string, action?: ToastOptions['action']) => void {
  const here = useRef(false);
  useEffect(() => {
    here.current = true;
    // Loaded ahead, so the first one comes at once, also when the connection has gone by then.
    void withKit(() => undefined);
    return () => {
      here.current = false;
      void withKit(({ hideToast }) => {
        hideToast(slot);
      });
    };
  }, [slot]);
  return (message, action) => {
    void withKit(({ showToast }) => {
      if (here.current) showToast(message, { action, slot });
    });
  };
}

function subscribe(onChange: () => void): () => void {
  arrived = onChange;
  return () => {
    arrived = () => undefined;
  };
}

/** Once, in the app shell. */
export function Toasts({ label }: { label: string }) {
  const loaded = useSyncExternalStore(
    subscribe,
    () => kit,
    () => null,
  );
  return loaded && <loaded.Toaster label={label} />;
}
