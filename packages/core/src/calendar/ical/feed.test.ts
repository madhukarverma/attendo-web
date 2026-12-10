import ICAL from 'ical.js';
import { describe, expect, it } from 'vitest';
import { TEST_NOW, nth } from '../../test-support/seed';
import { type FeedInput, buildFeed, feedUid } from './feed';

const input: FeedInput = {
  calendarName: 'Attendo · Asha',
  timeZone: 'Asia/Kolkata',
  now: TEST_NOW,
  classes: [
    {
      uid: feedUid('timetable_slots', 'slot-1', '2026-09-15'),
      date: '2026-09-15',
      startsAt: '09:00',
      endsAt: '09:50',
      summary: 'DSA',
      location: 'B201',
      description: null,
    },
    {
      uid: feedUid('group_timetable_slots', 'slot-2', '2026-09-15'),
      date: '2026-09-15',
      startsAt: '14:00:00',
      endsAt: '15:00:00',
      summary: 'OS, Operating Systems',
      location: null,
      description: 'Room changed to A105; bring notes',
    },
  ],
  events: [
    {
      uid: feedUid('calendar_events', 'ev-1', '2026-09-16'),
      startsOn: '2026-09-16',
      endsOn: '2026-09-18',
      summary: '1st Assessment',
      description: 'Official calendar',
    },
    {
      uid: feedUid('personal_events', 'ev-2', '2026-12-31'),
      startsOn: '2026-12-31',
      endsOn: '2026-12-31',
      summary: 'New year party',
      description: null,
    },
  ],
  reminders: [
    {
      uid: feedUid('reminders', 'rem-1', '2026-09-20'),
      date: '2026-09-20',
      time: '20:30',
      summary: 'Submit the DBMS assignment',
    },
  ],
};

function parse(feed: string) {
  return new ICAL.Component(ICAL.parse(feed) as unknown[]);
}

function prop(component: ICAL.Component, name: string): string {
  const value = component.getFirstPropertyValue(name);
  return typeof value === 'string' ? value : (value?.toString() ?? '');
}

describe('CAL-F-010 calendar feed', () => {
  const feed = buildFeed(input);
  const calendar = parse(feed);
  const events = calendar.getAllSubcomponents('vevent');

  it('CAL-F-010 validates against an RFC 5545 parser (ical.js)', () => {
    expect(calendar.name).toBe('vcalendar');
    expect(prop(calendar, 'version')).toBe('2.0');
    expect(prop(calendar, 'prodid')).toBe('-//Attendo//Attendo Web//EN');
    expect(events).toHaveLength(5);
  });

  it('CAL-F-010 names the calendar "Attendo · {display name}" with the time zone as metadata', () => {
    expect(prop(calendar, 'x-wr-calname')).toBe('Attendo · Asha');
    expect(prop(calendar, 'name')).toBe('Attendo · Asha');
    expect(prop(calendar, 'x-wr-timezone')).toBe('Asia/Kolkata');
  });

  it('CAL-F-010 writes class times in UTC', () => {
    const dsa = nth(events, 0);
    const os = nth(events, 1);
    expect(prop(dsa, 'uid')).toBe('timetable_slots-slot-1-2026-09-15@attendo');
    expect(prop(dsa, 'dtstart')).toBe('2026-09-15T03:30:00Z');
    expect(prop(dsa, 'dtend')).toBe('2026-09-15T04:20:00Z');
    expect(prop(dsa, 'location')).toBe('B201');
    expect(dsa.hasProperty('description')).toBe(false);
    expect(prop(os, 'summary')).toBe('OS, Operating Systems');
    expect(prop(os, 'description')).toBe('Room changed to A105; bring notes');
    expect(os.hasProperty('location')).toBe(false);
    expect(prop(os, 'dtstamp')).toBe('2026-09-15T03:30:00Z');
  });

  it('CAL-F-010 writes calendar events as all-day events with an exclusive end', () => {
    const exam = nth(events, 2);
    expect(prop(exam, 'uid')).toBe('calendar_events-ev-1-2026-09-16@attendo');
    expect(prop(exam, 'dtstart')).toBe('2026-09-16');
    expect(prop(exam, 'dtend')).toBe('2026-09-19');
    expect(prop(exam, 'description')).toBe('Official calendar');
    const party = nth(events, 3);
    expect(prop(party, 'dtstart')).toBe('2026-12-31');
    expect(prop(party, 'dtend')).toBe('2027-01-01');
    expect(party.hasProperty('description')).toBe(false);
  });

  it('CAL-F-010 writes a reminder as a timed event with a 0-minute alarm', () => {
    const reminder = nth(events, 4);
    expect(prop(reminder, 'dtstart')).toBe('2026-09-20T15:00:00Z');
    expect(reminder.hasProperty('dtend')).toBe(false);
    const alarm = reminder.getFirstSubcomponent('valarm');
    if (!alarm) throw new Error('The reminder has no alarm');
    expect(prop(alarm, 'action')).toBe('DISPLAY');
    const trigger = alarm.getFirstPropertyValue('trigger') as ICAL.Duration;
    expect(trigger.toSeconds()).toBe(0);
  });

  it('CAL-F-010 UIDs are unique and stable between fetches', () => {
    const uids = events.map((event) => prop(event, 'uid'));
    expect(new Set(uids).size).toBe(uids.length);
    const later = parse(buildFeed({ ...input, now: new Date('2026-09-16T00:00:00Z') }));
    expect(later.getAllSubcomponents('vevent').map((event) => prop(event, 'uid'))).toEqual(uids);
  });

  it('CAL-F-010 uses CRLF line endings and folds long lines', () => {
    expect(feed.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(feed.replace(/\r\n/g, '')).not.toContain('\n');
    const longName = 'x'.repeat(200);
    const folded = buildFeed({ ...input, calendarName: longName });
    for (const line of folded.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75);
    expect(prop(parse(folded), 'x-wr-calname')).toBe(longName);
  });

  it('CAL-F-010 an empty feed is still a valid calendar', () => {
    const empty = parse(buildFeed({ ...input, classes: [], events: [], reminders: [] }));
    expect(empty.getAllSubcomponents('vevent')).toHaveLength(0);
  });
});
