// Converts between instants and wall-clock time in a named time zone with the built-in Intl API,
// so packages/core stays free of extra dependencies (spec 4.5). The zone always comes from the
// institution row (ACAD-F-001); nothing here assumes Asia/Kolkata.
import { type IsoDate, toEpochDay } from './iso-date';
import { type LocalTime, toMinutes } from './local-time';

export interface ZonedDateTime {
  date: IsoDate;
  /** 'HH:mm' */
  time: LocalTime;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function partsAt(epochMs: number, timeZone: string): Parts {
  const parts: Parts = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
  for (const part of formatterFor(timeZone).formatToParts(new Date(epochMs))) {
    if (part.type in parts) parts[part.type as keyof Parts] = Number(part.value);
  }
  return parts;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** The wall-clock date and time of `instant` in `timeZone`. */
export function toZoned(instant: Date, timeZone: string): ZonedDateTime {
  const p = partsAt(instant.getTime(), timeZone);
  return {
    date: `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`,
    time: `${pad(p.hour)}:${pad(p.minute)}`,
  };
}

/** Minutes the zone is ahead of UTC at that instant. */
function offsetMinutes(epochMs: number, timeZone: string): number {
  const p = partsAt(epochMs, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  const wholeSecond = Math.floor(epochMs / 1000) * 1000;
  return Math.round((asUtc - wholeSecond) / 60_000);
}

/**
 * The instant at which the wall clock in `timeZone` shows `date` and `time`. A time skipped by a
 * daylight-saving jump resolves to the later offset, like most calendar apps.
 */
export function zonedToUtc(date: IsoDate, time: LocalTime, timeZone: string): Date {
  const wall = toEpochDay(date) * 86_400_000 + toMinutes(time) * 60_000;
  const first = wall - offsetMinutes(wall, timeZone) * 60_000;
  const second = wall - offsetMinutes(first, timeZone) * 60_000;
  return new Date(second);
}
