// Calendar dates in the college's time zone (spec 0.6), never the phone's own. The caller passes
// the instant, from a Clock, and the zone, from the college's row (ACAD-F-001).

/** A calendar date as `YYYY-MM-DD`, the shape of a Postgres `date`. It sorts as a string. */
export type IsoDate = string;

/** A time of the day at the college as `HH:MM`, 00:00 to 23:59. It sorts as a string too. */
export type LocalTime = string;

/** The first and the last day that a saved row can name. A wrong year is most often a slip. */
export const FIRST_DATE: IsoDate = '2000-01-01';
export const LAST_DATE: IsoDate = '2099-12-31';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const LOCAL_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const DAY_MS = 24 * 60 * 60 * 1000;

interface WallClock {
  date: IsoDate;
  /** 0 to 23. */
  hour: number;
  minute: number;
}

/** One for each time zone, kept: making one takes far longer than using it. */
const formats = new Map<string, Intl.DateTimeFormat>();

function formatOf(timeZone: string): Intl.DateTimeFormat {
  const known = formats.get(timeZone);
  if (known) return known;
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  formats.set(timeZone, format);
  return format;
}

/** The date and time that a clock on the wall in `timeZone` shows at `instant`. */
export function wallClock(instant: Date, timeZone: string): WallClock {
  const parts = formatOf(timeZone).formatToParts(instant);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
  return {
    date: `${read('year')}-${read('month')}-${read('day')}`,
    hour: Number(read('hour')),
    minute: Number(read('minute')),
  };
}

/** The date in `timeZone` at `instant`: the college's "today" when the instant is now. */
export function localDate(instant: Date, timeZone: string): IsoDate {
  return wallClock(instant, timeZone).date;
}

/** The time in `timeZone` at `instant`: the college's "now" when the instant is now. */
export function localTime(instant: Date, timeZone: string): LocalTime {
  const { hour, minute } = wallClock(instant, timeZone);
  return [hour, minute].map((part) => String(part).padStart(2, '0')).join(':');
}

/** True for a time of the day written as `HH:MM`; 24:00 isn't one. */
export function isLocalTime(value: string): boolean {
  return LOCAL_TIME.test(value);
}

/** Midnight UTC of a date's year, month and day. Too large a day rolls over into later months. */
function utcMidnight(date: IsoDate, addedDays = 0): Date {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + addedDays));
}

/** True for a real calendar date written as `YYYY-MM-DD`; 2026-02-29 isn't one. */
export function isIsoDate(value: string): boolean {
  return ISO_DATE.test(value) && utcMidnight(value).toISOString().startsWith(value);
}

/** Throws a RangeError unless `value` is a real date written as `YYYY-MM-DD`. */
export function assertIsoDate(value: string): void {
  if (!isIsoDate(value)) {
    throw new RangeError(`Expected an ISO date (YYYY-MM-DD), got "${value}"`);
  }
}

/** `date` moved by `days`; a negative number moves back. */
export function addDays(date: IsoDate, days: number): IsoDate {
  assertIsoDate(date);
  return utcMidnight(date, days).toISOString().slice(0, 10);
}

/** Whole days from one date to another; negative when `to` is the earlier one. */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  assertIsoDate(from);
  assertIsoDate(to);
  return (utcMidnight(to).getTime() - utcMidnight(from).getTime()) / DAY_MS;
}

/** The day of the week a date is, 1 for Monday to 7 for Sunday (5.4). */
export function isoWeekday(date: IsoDate): number {
  assertIsoDate(date);
  // JavaScript counts Sunday as 0.
  return utcMidnight(date).getUTCDay() || 7;
}

/** Whether a date is one of the college's weekend days (5.5): 1 for Monday to 7 for Sunday. */
export function isWeekend(date: IsoDate, weekendDays: readonly number[]): boolean {
  return weekendDays.includes(isoWeekday(date));
}
