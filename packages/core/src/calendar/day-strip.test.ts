import { describe, expect, it } from 'vitest';
import { NITT_WEEKEND, julyCalendar } from '../test-support/seed';
import { classDayCalendar, sessionBounds } from './class-days';
import { dayInfo, dayStripRange } from './day-strip';

const bounds = sessionBounds(julyCalendar);
const term = { startsOn: '2026-08-13', endsOn: '2026-12-17' };
const days = classDayCalendar({ weekendDays: NITT_WEEKEND, events: julyCalendar, ...bounds });

describe('5.5 day strip and tints (CAL-F-001)', () => {
  it('5.5 day strip range: min(classesStart, today - 7) to max(semesterEnd, today + 7)', () => {
    expect(dayStripRange('2026-09-15', bounds, term)).toEqual({
      from: '2026-08-13',
      to: '2026-12-17',
    });
    expect(dayStripRange('2026-08-15', bounds, term)).toEqual({
      from: '2026-08-08',
      to: '2026-12-17',
    });
    expect(dayStripRange('2026-12-15', bounds, term)).toEqual({
      from: '2026-08-13',
      to: '2026-12-22',
    });
  });

  it('5.5 day strip range falls back to the term dates', () => {
    const empty = { classesStart: null, classesEnd: null, semesterEnd: null };
    expect(dayStripRange('2026-09-15', empty, term)).toEqual({
      from: '2026-08-13',
      to: '2026-12-17',
    });
  });

  it('CAL-F-001 tints a day by its highest-priority kind, else the weekend', () => {
    expect(dayInfo('2026-09-17', days, julyCalendar)).toEqual({
      date: '2026-09-17',
      weekday: 4,
      isWeekend: false,
      isHoliday: false,
      isClassDay: true,
      kinds: ['exam'],
      tint: 'exam',
    });
    // Festember, Fri 25 Sep to Sun 27 Sep.
    expect(dayInfo('2026-09-26', days, julyCalendar)).toMatchObject({
      isWeekend: true,
      isHoliday: true,
      tint: 'holiday',
    });
    expect(dayInfo('2026-09-19', days, julyCalendar)).toMatchObject({ kinds: [], tint: 'weekend' });
    expect(dayInfo('2026-09-15', days, julyCalendar)).toMatchObject({ kinds: [], tint: null });
    // A lab exam on a Saturday shows as an exam.
    expect(dayInfo('2026-12-05', days, julyCalendar)).toMatchObject({
      isWeekend: true,
      tint: 'exam',
    });
  });

  it('CAL-F-001 lists each kind once, highest first, for the dots', () => {
    const events = [
      ...julyCalendar,
      {
        id: 'p',
        kind: 'deadline' as const,
        startsOn: '2026-11-26',
        endsOn: '2026-11-26',
        title: 'x',
        source: 'personal' as const,
      },
    ];
    expect(dayInfo('2026-11-26', days, events).kinds).toEqual(['deadline']);
    const exams = [
      ...julyCalendar,
      {
        id: 'q',
        kind: 'exam' as const,
        startsOn: '2026-11-26',
        endsOn: '2026-11-26',
        title: 'Quiz',
        source: 'personal' as const,
      },
    ];
    expect(dayInfo('2026-11-26', days, exams).kinds).toEqual(['exam', 'deadline']);
  });
});
