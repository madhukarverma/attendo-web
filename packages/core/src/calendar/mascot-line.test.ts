import { describe, expect, it } from 'vitest';
import { NITT_WEEKEND, januaryCalendar, julyCalendar } from '../test-support/seed';
import { visibleEvents } from './events';
import { lowerFirst, mascotLine } from './mascot-line';
import type { CalendarEvent } from './types';

const line = (date: string, events: readonly CalendarEvent[] = julyCalendar) =>
  mascotLine(date, events, NITT_WEEKEND);

describe('5.5 mascot line (HOME-F-003)', () => {
  it('HOME-F-003 classes_start and classes_end', () => {
    expect(line('2026-08-13')).toEqual({ case: 'classes_start' });
    expect(line('2026-11-25')).toEqual({ case: 'classes_end' });
  });

  it('HOME-F-003 a holiday beats the weekend line', () => {
    // Independence Day 2026 is a Saturday.
    expect(line('2026-08-15')).toEqual({ case: 'holiday', title: 'Independence Day' });
  });

  it('HOME-F-003 exams show "(day x of y)" only when longer than a day', () => {
    expect(line('2026-09-17')).toEqual({
      case: 'exam',
      title: '1st Assessment',
      day: { x: 2, y: 3 },
    });
    expect(line('2026-12-04')).toEqual({
      case: 'exam',
      title: 'Final assessment for theory courses',
      day: { x: 1, y: 14 },
    });
    const oneDay: CalendarEvent[] = [
      {
        id: 'q',
        kind: 'exam',
        startsOn: '2026-10-06',
        endsOn: '2026-10-06',
        title: 'Quiz',
        source: 'personal',
      },
    ];
    expect(line('2026-10-06', oneDay)).toEqual({ case: 'exam', title: 'Quiz', day: null });
  });

  it('HOME-F-003 a deadline lowercases the first letter of its title', () => {
    expect(line('2026-08-25')).toEqual({ case: 'deadline', title: 'last date for I CCM' });
    expect(lowerFirst('')).toBe('');
  });

  it('HOME-F-003 events show "(day x of y)" too', () => {
    const semesterTwo = visibleEvents(januaryCalendar, {
      programmeId: 'programme-mca',
      session: '2027-01',
      semester: 2,
    });
    expect(line('2027-01-08', semesterTwo)).toEqual({
      case: 'event',
      title: 'Revaluation for July 2026 session courses',
      day: { x: 2, y: 2 },
    });
    expect(line('2027-01-11', semesterTwo)).toEqual({
      case: 'event',
      title: '1st class committee meeting; course plan upload in portal',
      day: null,
    });
  });

  it('ACAD-F-002 on 4 Jan 2027 the Semester II line is "Classes start today"', () => {
    const semesterTwo = visibleEvents(januaryCalendar, {
      programmeId: 'programme-mca',
      session: '2027-01',
      semester: 2,
    });
    expect(line('2027-01-04', semesterTwo)).toEqual({ case: 'classes_start' });
  });

  it('HOME-F-003 the weekend line, when no event covers the day', () => {
    expect(line('2026-09-19')).toEqual({ case: 'weekend' });
  });

  it('HOME-F-003 then the next event within 3 days', () => {
    // At the test clock (Tue 15 Sep 2026), the 1st Assessment starts tomorrow.
    expect(line('2026-09-15')).toEqual({ case: 'upcoming', title: '1st Assessment', inDays: 1 });
    expect(line('2026-09-01')).toEqual({ case: 'upcoming', title: 'Sportsfete', inDays: 3 });
  });

  it('HOME-F-003 no line when nothing is near', () => {
    expect(line('2026-10-06')).toBeNull();
    expect(line('2026-10-06', [])).toBeNull();
  });

  it('5.5 the nearest upcoming event wins, then the higher priority', () => {
    const events: CalendarEvent[] = [
      {
        id: 'd',
        kind: 'deadline',
        startsOn: '2026-10-08',
        endsOn: '2026-10-08',
        title: 'Form',
        source: 'personal',
      },
      {
        id: 'e',
        kind: 'exam',
        startsOn: '2026-10-08',
        endsOn: '2026-10-08',
        title: 'Quiz',
        source: 'personal',
      },
      {
        id: 'h',
        kind: 'holiday',
        startsOn: '2026-10-09',
        endsOn: '2026-10-09',
        title: 'Off',
        source: 'personal',
      },
    ];
    expect(line('2026-10-06', events)).toEqual({ case: 'upcoming', title: 'Quiz', inDays: 2 });
  });
});
