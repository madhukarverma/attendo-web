'use client';
import { useSyncExternalStore } from 'react';

// Installing Attendo like an app (spec 4.8, Stage 2 D7). Chrome and Edge, on Android and computers,
// say that a site can be installed with an event that TypeScript doesn't know; Safari and Firefox
// have a menu of their own for it, which /help explains.

interface InstallOffer extends Event {
  /** Asks the student, once per event. The browser makes another offer after a "no". */
  prompt: () => Promise<unknown>;
}

let offer: InstallOffer | null = null;
let changed: () => void = () => undefined;

function setOffer(next: InstallOffer | null): void {
  offer = next;
  changed();
}

// It can come before anything is drawn, so this listens as soon as the shell's code runs.
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Nothing pops up by itself: the avatar's menu has it.
    event.preventDefault();
    setOffer(event as InstallOffer);
  });
  window.addEventListener('appinstalled', () => {
    setOffer(null);
  });
}

function install(): void {
  const current = offer;
  setOffer(null);
  void current?.prompt();
}

function subscribe(onChange: () => void): () => void {
  changed = onChange;
  return () => {
    changed = () => undefined;
  };
}

/** Has the browser ask the student whether to install Attendo; null while it can't. */
export function useInstall(): (() => void) | null {
  const offered = useSyncExternalStore(
    subscribe,
    () => offer !== null,
    () => false,
  );
  return offered ? install : null;
}
