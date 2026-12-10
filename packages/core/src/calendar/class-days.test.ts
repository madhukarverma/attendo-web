import { describe, expect, it } from 'vitest';
import { NITT_WEEKEND, januaryCalendar, julyCalendar } from '../test-support/seed';
import { classDayCalendar, countClassDays, sessionBounds } from './class-days';
import { visibleEvents } from './events';
import type { CalendarEvent } from './types';

const semesterTwo = visibleEvents(januaryCalendar, {
  programmeId: 'programme-mca',
  session: '2027-01',
  semester: 2,
});

function calendarFor(events: readonly CalendarEvent[]) {
  const bounds = sessionBounds(events);
  return { bounds, days: classDayCalendar({ weekendDays: NITT_WEEKEND, events, ...bounds }) };
}

describe('5.5 class days', () => {
  it('5.5 July 2026 session: 68 class days from 13 Aug to 25 Nov 2026', () => {
    const { bounds, days } = calendarFor(julyCalendar);
    expect(bounds).toEqual({
      classesStart: '2026-08-13',
      classesEnd: '2026-11-25',
      semesterEnd: '2026-12-17',
    });
    expect(countClassDays(days, '2026-08-13', '2026-11-25')).toBe(68);
    expect(countClassDays(days, '2026-08-01', '2026-12-31')).toBe(68);
  });

  it('5.5 January 2027 session: 70 class days from 4 Jan to 21 Apr 2027', () => {
    const { bounds, days } = calendarFor(semesterTwo);
    expect(bounds).toEqual({
      classesStart: '2027-01-04',
      classesEnd: '2027-04-21',
      semesterEnd: '2027-05-14',
    });
    expect(countClassDays(days, '2027-01-04', '2027-04-21')).toBe(70);
  });

  it('5.5 isHoliday(d): a weekend day, or a holiday event covers d', () => {
    const { days } = calendarFor(julyCalendar);
    expect(days.isHoliday('2026-09-19')).toBe(true); // Saturday
    expect(days.isWeekend('2026-09-19')).toBe(true);
    expect(days.isHoliday('2026-09-14')).toBe(true); // Ganesh Chaturthi, a Monday
    expect(days.isWeekend('2026-09-14')).toBe(false);
    expect(days.isHoliday('2026-09-04')).toBe(true); // Sportsfete, first day
    expect(days.isHoliday('2026-09-15')).toBe(false);
  });

  it('5.5 isClassDay(d) needs the date between classes start and end, and no holiday', () => {
    const { days } = calendarFor(julyCalendar);
    expect(days.isClassDay('2026-09-15')).toBe(true);
    expect(days.isClassDay('2026-09-16')).toBe(true); // exams don't stop classes
    expect(days.isClassDay('2026-08-12')).toBe(false); // before classes start
    expect(days.isClassDay('2026-11-26')).toBe(false); // after classes end
    expect(days.isClassDay('2026-09-14')).toBe(false);
  });

  it("5.5 without both classes_start and classes_end, a class day is any day that isn't a holiday", () => {
    const onlyStart: CalendarEvent[] = [
      {
        id: 's',
        kind: 'classes_start',
        startsOn: '2026-08-13',
        endsOn: '2026-08-13',
        title: 'Start',
        source: 'official',
      },
    ];
    const { days } = calendarFor(onlyStart);
    expect(days.isClassDay('2026-08-12')).toBe(true);
    expect(days.isClassDay('2026-08-15')).toBe(false); // Saturday
    expect(calendarFor([]).days.isClassDay('2030-01-01')).toBe(true);
  });

  it('5.5 personal and class group holidays count; only official events move the bounds', () => {
    const events: CalendarEvent[] = [
      ...julyCalendar,
      {
        id: 'p',
        kind: 'holiday',
        startsOn: '2026-09-15',
        endsOn: '2026-09-15',
        title: 'Home',
        source: 'personal',
      },
      {
        id: 'g',
        kind: 'classes_end',
        startsOn: '2026-12-31',
        endsOn: '2026-12-31',
        title: 'x',
        source: 'class_group',
      },
      {
        id: 'q',
        kind: 'exam',
        startsOn: '2027-01-02',
        endsOn: '2027-01-02',
        title: 'x',
        source: 'personal',
      },
    ];
    const { bounds, days } = calendarFor(events);
    expect(days.isClassDay('2026-09-15')).toBe(false);
    expect(bounds.classesEnd).toBe('2026-11-25');
    expect(bounds.semesterEnd).toBe('2026-12-17');
  });

  it('5.5 semester end falls back to classes_end when there are no exams', () => {
    const noExams = julyCalendar.filter((e) => e.kind !== 'exam');
    expect(sessionBounds(noExams).semesterEnd).toBe('2026-11-25');
  });

  it('5.5 uses the first classes start, the last classes end and the last exam', () => {
    const official = (
      id: string,
      kind: CalendarEvent['kind'],
      startsOn: string,
      endsOn = startsOn,
    ): CalendarEvent => ({
      id,
      kind,
      startsOn,
      endsOn,
      title: id,
      source: 'official',
    });
    const bounds = sessionBounds([
      official('s2', 'classes_start', '2026-08-20'),
      official('s1', 'classes_start', '2026-08-13'),
      official('s3', 'classes_start', '2026-08-27'),
      official('e1', 'classes_end', '2026-11-25'),
      official('e0', 'classes_end', '2026-11-20'),
      official('e2', 'classes_end', '2026-11-27'),
      official('x2', 'exam', '2026-12-04', '2026-12-17'),
      official('x1', 'exam', '2026-12-01', '2026-12-03'),
      official('h', 'holiday', '2026-12-25'),
    ]);
    expect(bounds).toEqual({
      classesStart: '2026-08-13',
      classesEnd: '2026-11-27',
      semesterEnd: '2026-12-17',
    });
  });
});
