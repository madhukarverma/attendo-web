// Calendar arithmetic in a named time zone, with Intl only (packages/core does no I/O and imports
// only zod, date-fns and uuid). Time zones come from the institution row (ACAD-F-001).

interface LocalParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function localParts(instant: Date, timeZone: string): LocalParts {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(instant);
  const value = (type: Intl.DateTimeFormatPartTypes): number =>
    Number(parts.find((part) => part.type === type)?.value);
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hour: value('hour'),
    minute: value('minute'),
    second: value('second'),
  };
}

/** Milliseconds the zone is ahead of UTC at that instant (+05:30 gives 19,800,000). */
function offsetAt(instant: Date, timeZone: string): number {
  const p = localParts(instant, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/** The calendar date of the instant in the zone, as yyyy-MM-dd. */
export function localDate(instant: Date, timeZone: string): string {
  const p = localParts(instant, timeZone);
  const pad = (n: number, width: number): string => String(n).padStart(width, '0');
  return `${pad(p.year, 4)}-${pad(p.month, 2)}-${pad(p.day, 2)}`;
}

export interface DailyTime {
  hour: number;
  minute: number;
  timeZone: string;
}

/** The first instant at or after `after` whose local time in the zone is hour:minute. */
export function nextDailyTime(after: Date, at: DailyTime): Date {
  const p = localParts(after, at.timeZone);
  const today = fromWallClock(
    Date.UTC(p.year, p.month - 1, p.day, at.hour, at.minute),
    at.timeZone,
  );
  if (today.getTime() >= after.getTime()) {
    return today;
  }
  // Date.UTC rolls day 32 over into the next month, and so on.
  return fromWallClock(Date.UTC(p.year, p.month - 1, p.day + 1, at.hour, at.minute), at.timeZone);
}

/** The instant at which the zone's clocks show the given wall-clock time (written as UTC). */
function fromWallClock(wallClock: number, timeZone: string): Date {
  // Two passes settle the offset on days when it changes (zones with daylight saving time).
  const firstGuess = new Date(wallClock - offsetAt(new Date(wallClock), timeZone));
  return new Date(wallClock - offsetAt(firstGuess, timeZone));
}
