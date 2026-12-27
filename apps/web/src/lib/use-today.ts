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
 * What `read` makes of the time now: from the device's clock in the college's time zone (spec 0.6),
 * never the phone's own. It moves on with the page open. Null until the zone is known.
 */
export function useCollegeTime<T extends string>(
  timeZone: string | null,
  read: (now: Date, timeZone: string) => T,
): T | null {
  const now = () => (timeZone === null ? null : read(systemClock.now(), timeZone));
  return useSyncExternalStore(subscribe, now, now);
}

/** The college's date now, which changes at midnight. */
export function useToday(timeZone: string | null): IsoDate | null {
  return useCollegeTime(timeZone, localDate);
}
