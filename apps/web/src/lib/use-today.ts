'use client';
import { localDate, systemClock, type IsoDate } from '@attendo/core';
import { useSyncExternalStore } from 'react';

const MINUTE_MS = 60_000;

/** Looks again every minute, and when the tab comes back: a phone stops its timers meanwhile. */
function subscribe(onChange: () => void): () => void {
  const timer = window.setInterval(onChange, MINUTE_MS);
  document.addEventListener('visibilitychange', onChange);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onChange);
  };
}

/**
 * The college's date now (spec 0.6): from the device's clock in the college's time zone, never the
 * phone's own. It moves on at midnight with the page open. Null until the zone is known.
 */
export function useToday(timeZone: string | null): IsoDate | null {
  const read = () => (timeZone === null ? null : localDate(systemClock.now(), timeZone));
  return useSyncExternalStore(subscribe, read, read);
}
