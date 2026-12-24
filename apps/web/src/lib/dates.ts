import type { IsoDate } from '@attendo/core';

// Spec 0.6 and 4.7: a date with a year reads `d MMM yyyy` ("4 Jan 2027"), in `en-IN` and India
// Standard Time, the institution's time zone. One formatter for every screen that shows one.
const DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

export function formatDate(date: Date): string {
  return DATE.format(date);
}

// A calendar date is the same day everywhere: read as UTC, and shown as UTC.
const DAY = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/** A calendar date without its year, `EEE, d MMM` (0.6): "Wed, 5 Aug". */
export function formatDay(date: IsoDate): string {
  return DAY.format(new Date(date));
}
