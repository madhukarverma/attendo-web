// Builds the calendar feed (CAL-F-010, ADR-0011): an RFC 5545 VCALENDAR with timed classes,
// all-day events and timed reminders. Every word shown to people (calendar name, summaries,
// descriptions) comes from the caller, which reads apps/web/messages/en.json (spec 4.7).
import { type IsoDate, addDays } from '../../dates/iso-date';
import type { LocalTime } from '../../dates/local-time';
import { zonedToUtc } from '../../dates/zoned';
import { escapeText, foldLine } from './text';

export interface FeedClass {
  uid: string;
  date: IsoDate;
  startsAt: LocalTime;
  endsAt: LocalTime;
  summary: string;
  location: string | null;
  description: string | null;
}

export interface FeedAllDayEvent {
  uid: string;
  startsOn: IsoDate;
  /** Inclusive, like the database. The feed writes the exclusive end RFC 5545 wants. */
  endsOn: IsoDate;
  summary: string;
  description: string | null;
}

export interface FeedReminder {
  uid: string;
  date: IsoDate;
  time: LocalTime;
  summary: string;
}

export interface FeedInput {
  /** "Attendo · {display name}" (CAL-F-010 item 4). */
  calendarName: string;
  /** The institution's time zone, written as X-WR-TIMEZONE; times themselves are UTC. */
  timeZone: string;
  /** DTSTAMP for every component. */
  now: Date;
  classes: readonly FeedClass[];
  events: readonly FeedAllDayEvent[];
  /** Only when the user ticked "Include reminders". */
  reminders: readonly FeedReminder[];
}

/** Stable UIDs (CAL-F-010 item 4): `<table>-<id>-<date>@attendo`. */
export function feedUid(table: string, id: string, date: IsoDate): string {
  return `${table}-${id}-${date}@attendo`;
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** '20260915T033000Z' */
function utcStamp(instant: Date): string {
  return (
    `${String(instant.getUTCFullYear())}${pad(instant.getUTCMonth() + 1)}${pad(instant.getUTCDate())}` +
    `T${pad(instant.getUTCHours())}${pad(instant.getUTCMinutes())}${pad(instant.getUTCSeconds())}Z`
  );
}

/** '20260915' */
function dateValue(date: IsoDate): string {
  return date.replaceAll('-', '');
}

function text(name: string, value: string): string {
  return `${name}:${escapeText(value)}`;
}

export function buildFeed(input: FeedInput): string {
  const stamp = `DTSTAMP:${utcStamp(input.now)}`;
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Attendo//Attendo Web//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    text('NAME', input.calendarName),
    text('X-WR-CALNAME', input.calendarName),
    text('X-WR-TIMEZONE', input.timeZone),
  ];

  for (const item of input.classes) {
    lines.push(
      'BEGIN:VEVENT',
      text('UID', item.uid),
      stamp,
      `DTSTART:${utcStamp(zonedToUtc(item.date, item.startsAt, input.timeZone))}`,
      `DTEND:${utcStamp(zonedToUtc(item.date, item.endsAt, input.timeZone))}`,
      text('SUMMARY', item.summary),
    );
    if (item.location) lines.push(text('LOCATION', item.location));
    if (item.description) lines.push(text('DESCRIPTION', item.description));
    lines.push('TRANSP:OPAQUE', 'END:VEVENT');
  }

  for (const item of input.events) {
    lines.push(
      'BEGIN:VEVENT',
      text('UID', item.uid),
      stamp,
      `DTSTART;VALUE=DATE:${dateValue(item.startsOn)}`,
      `DTEND;VALUE=DATE:${dateValue(addDays(item.endsOn, 1))}`,
      text('SUMMARY', item.summary),
    );
    if (item.description) lines.push(text('DESCRIPTION', item.description));
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }

  for (const item of input.reminders) {
    // No DTEND: a timed event without one ends when it starts (RFC 5545 3.6.1).
    lines.push(
      'BEGIN:VEVENT',
      text('UID', item.uid),
      stamp,
      `DTSTART:${utcStamp(zonedToUtc(item.date, item.time, input.timeZone))}`,
      text('SUMMARY', item.summary),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      text('DESCRIPTION', item.summary),
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
