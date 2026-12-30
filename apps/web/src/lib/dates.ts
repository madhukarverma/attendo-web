import type { IsoDate } from '@attendo/core';

// Each set up for the first date it writes: that takes a slow phone some milliseconds, and most
// pages show dates in one of these ways, or in none.
function formatter(options: Intl.DateTimeFormatOptions): (date: Date) => string {
  let format: Intl.DateTimeFormat | undefined;
  return (date) => {
    format ??= new Intl.DateTimeFormat('en-IN', options);
    return format.format(date);
  };
}

/**
 * Spec 0.6 and 4.7: a date with a year reads `d MMM yyyy` ("4 Jan 2027"), in `en-IN` and India
 * Standard Time, the institution's time zone. One formatter for every screen that shows one.
 */
export const formatDate = formatter({
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

// A calendar date is the same day everywhere: read as UTC, and shown as UTC.
const day = formatter({ weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const weekdayInitial = formatter({ weekday: 'narrow', timeZone: 'UTC' });
const dayOfMonth = formatter({ day: 'numeric', timeZone: 'UTC' });
const month = formatter({ month: 'long', year: 'numeric', timeZone: 'UTC' });

/** A calendar date without its year, `EEE, d MMM` (0.6): "Wed, 5 Aug". */
export function formatDay(date: IsoDate): string {
  return day(new Date(date));
}

/** "W" for a Wednesday. */
export function formatWeekdayInitial(date: IsoDate): string {
  return weekdayInitial(new Date(date));
}

/** "5" for the 5th. */
export function formatDayOfMonth(date: IsoDate): string {
  return dayOfMonth(new Date(date));
}

/** The month a calendar date is in: "August 2026". */
export function formatMonth(date: IsoDate): string {
  return month(new Date(date));
}
