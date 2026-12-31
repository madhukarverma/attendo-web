import type { IsoDate, LocalTime } from '@attendo/core';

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

const WEEKDAY_INITIAL = new Intl.DateTimeFormat('en-IN', { weekday: 'narrow', timeZone: 'UTC' });
const DAY_OF_MONTH = new Intl.DateTimeFormat('en-IN', { day: 'numeric', timeZone: 'UTC' });

/** "W" for a Wednesday. */
export function formatWeekdayInitial(date: IsoDate): string {
  return WEEKDAY_INITIAL.format(new Date(date));
}

/** "5" for the 5th. */
export function formatDayOfMonth(date: IsoDate): string {
  return DAY_OF_MONTH.format(new Date(date));
}

const WEEKDAY_SHORT = new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' });
const WEEKDAY = new Intl.DateTimeFormat('en-IN', { weekday: 'long', timeZone: 'UTC' });

/** The days of the week from Monday (0.6): "Mon" and "Monday" first. */
export const WEEKDAYS: readonly { short: string; name: string }[] = [3, 4, 5, 6, 7, 8, 9].map(
  (day) => {
    // 3 Aug 2026 is a Monday.
    const date = Date.UTC(2026, 7, day);
    return { short: WEEKDAY_SHORT.format(date), name: WEEKDAY.format(date) };
  },
);

const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The month a calendar date is in: "August 2026". */
export function formatMonth(date: IsoDate): string {
  return MONTH.format(new Date(date));
}

/** A time of day, `h:mm a` (0.6): "2:00 PM" for 14:00. `Intl` would write "pm" in `en-IN`. */
export function formatTime(time: LocalTime): string {
  const hour = Number(time.slice(0, 2));
  return `${String(hour % 12 || 12)}${time.slice(2)} ${hour < 12 ? 'AM' : 'PM'}`;
}
