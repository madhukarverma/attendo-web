import { describe, expect, it } from 'vitest';
import { januaryCalendar } from '../test-support/seed';
import { compareEvents, eventsOn, validateEventDates, visibleEvents } from './events';
import type { CalendarEvent, InstitutionEvent } from './types';

const event = (
  id: string,
  kind: CalendarEvent['kind'],
  startsOn: string,
  endsOn = startsOn,
  title = id,
): CalendarEvent => ({ id, kind, startsOn, endsOn, title, source: 'personal' });

describe('5.5 calendar events (CAL-F-001, CAL-F-002)', () => {
  it('CAL-F-002 CAL-411 refuses an end date before the start date', () => {
    expect(validateEventDates('2026-09-16', '2026-09-18')).toBeNull();
    expect(validateEventDates('2026-09-16', '2026-09-16')).toBeNull();
    expect(validateEventDates('2026-09-18', '2026-09-16')).toBe('CAL-411');
    expect(validateEventDates('2026-09-18', 'soon')).toBe('CAL-411');
  });

  it('CAL-F-001 lists a day agenda by priority: holiday > exam > classes > event > deadline', () => {
    const events = [
      event('d', 'deadline', '2026-09-16'),
      event('e', 'event', '2026-09-16'),
      event('s', 'classes_start', '2026-09-16'),
      event('x', 'exam', '2026-09-15', '2026-09-17'),
      event('h', 'holiday', '2026-09-16'),
      event('later', 'holiday', '2026-09-17'),
    ];
    expect(eventsOn(events, '2026-09-16').map((e) => e.id)).toEqual(['h', 'x', 's', 'e', 'd']);
    expect(eventsOn(events, '2026-09-18')).toEqual([]);
  });

  it('5.5 breaks ties by start, then the shorter span, then the title', () => {
    const sorted = [
      event('b', 'exam', '2026-09-16', '2026-09-18', 'B'),
      event('long', 'exam', '2026-09-15', '2026-09-18', 'Z'),
      event('short', 'exam', '2026-09-15', '2026-09-16', 'Z'),
      event('a', 'exam', '2026-09-16', '2026-09-18', 'A'),
    ].sort(compareEvents);
    expect(sorted.map((e) => e.id)).toEqual(['short', 'long', 'a', 'b']);
  });

  it('5.5 shows a student only the events for their programme, session and semester', () => {
    const base: Omit<InstitutionEvent, 'id' | 'programmeId' | 'session' | 'semesters'> = {
      startsOn: '2027-02-10',
      endsOn: '2027-02-10',
      kind: 'event',
      title: 'x',
      source: 'official',
    };
    const events: InstitutionEvent[] = [
      { ...base, id: 'all', programmeId: null, session: null, semesters: null },
      { ...base, id: 'mine', programmeId: 'mca', session: '2027-01', semesters: [2, 4] },
      { ...base, id: 'other-programme', programmeId: 'msc', session: null, semesters: null },
      { ...base, id: 'other-session', programmeId: null, session: '2026-07', semesters: null },
      { ...base, id: 'other-semester', programmeId: null, session: null, semesters: [4, 6] },
    ];
    const scope = { programmeId: 'mca', session: '2027-01', semester: 2 };
    expect(visibleEvents(events, scope).map((e) => e.id)).toEqual(['all', 'mine']);
  });

  it('6.9 Semester II students never see the Project Phase II or Semesters IV and VI rows', () => {
    const scope = { programmeId: 'programme-mca', session: '2027-01', semester: 2 };
    const seen = visibleEvents(januaryCalendar, scope);
    expect(januaryCalendar).toHaveLength(42);
    expect(seen).toHaveLength(42 - 7);
    expect(seen.some((e) => e.title.includes('Project Phase II'))).toBe(false);
    expect(seen.some((e) => e.title.includes('Semesters IV and VI'))).toBe(false);
    const semesterSix = visibleEvents(januaryCalendar, { ...scope, semester: 6 });
    expect(semesterSix).toHaveLength(42);
  });
});
