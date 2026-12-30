import { describe, expect, test } from 'vitest';
import { own, semesterOne, semesterTwo, slot, WEEKEND } from '../test-fixtures/calendar';
import { mascotLine } from './mascot-line';

const days = { weekendDays: WEEKEND, events: semesterOne, slots: [] };
const january = { ...days, events: semesterTwo };

describe("HOME-F-003 5.5's lines on the college's own dates", () => {
  test.each([
    ['2026-08-13', { line: 'classes_start' }],
    ['2026-11-25', { line: 'classes_end' }],
    // A Saturday: the holiday goes before the weekend.
    ['2026-08-15', { line: 'holiday', title: 'Independence Day' }],
    ['2026-09-17', { line: 'exam', title: '1st Assessment', dayOf: { day: 2, of: 3 } }],
    ['2026-08-25', { line: 'deadline', title: 'last date for I CCM' }],
    ['2026-09-19', { line: 'weekend' }],
    // Tomorrow, and in 3 days; 4 days ahead is too far.
    ['2026-09-15', { line: 'upcoming', title: '1st Assessment', inDays: 1 }],
    ['2026-09-01', { line: 'upcoming', title: 'Sportsfete', inDays: 3 }],
    ['2026-08-31', null],
    ['2026-10-06', null],
  ])('HOME-F-003 Semester I on %s', (date, line) => {
    expect(mascotLine(date, days)).toEqual(line);
  });

  test.each([
    ['2027-01-04', { line: 'classes_start' }],
    [
      '2027-01-08',
      {
        line: 'event',
        title: 'Revaluation for July 2026 session courses',
        dayOf: { day: 2, of: 2 },
      },
    ],
    ['2027-02-26', { line: 'event', title: '2nd class committee meeting', dayOf: null }],
  ])('HOME-F-003 Semester II on %s', (date, line) => {
    expect(mascotLine(date, january)).toEqual(line);
  });
});

describe('HOME-F-003 which line wins', () => {
  test('HOME-F-003 the most important event of the day, the own ones too', () => {
    const events = [own('deadline', 'Form', '2026-10-06'), own('exam', 'Quiz', '2026-10-06')];
    expect(mascotLine('2026-10-06', { ...days, events })).toEqual({
      line: 'exam',
      title: 'Quiz',
      dayOf: null,
    });
  });

  test('HOME-F-003 the nearest event ahead, then the most important of that day', () => {
    const events = [
      own('holiday', 'Off', '2026-10-09'),
      own('deadline', 'Form', '2026-10-08'),
      own('exam', 'Quiz', '2026-10-08'),
    ];
    expect(mascotLine('2026-10-06', { ...days, events })).toEqual({
      line: 'upcoming',
      title: 'Quiz',
      inDays: 2,
    });
  });

  test('HOME-F-003 no weekend line on a weekend day with classes, but the event ahead', () => {
    const slots = [slot('lab', 6, '09:00', '12:00')];
    expect(mascotLine('2026-09-19', { ...days, slots })).toBeNull();
    // 24 Oct 2026 has no event within 3 days; 31 Oct has the 2nd Assessment.
    expect(mascotLine('2026-10-31', { ...days, slots })).toEqual({
      line: 'upcoming',
      title: '2nd Assessment',
      inDays: 3,
    });
    // After the session's classes that Saturday is a weekend day again.
    expect(mascotLine('2026-12-19', { ...days, slots })).toEqual({ line: 'weekend' });
  });

  test.each([
    ['Last date', 'last date'],
    ['Élan form', 'élan form'],
    ['DBMS assignment', 'DBMS assignment'],
    ['C assignment', 'C assignment'],
    ['2nd draft', '2nd draft'],
  ])('HOME-F-003 "Reminder: ..." with the title "%s"', (title, inside) => {
    const events = [own('deadline', title, '2026-10-06')];
    expect(mascotLine('2026-10-06', { ...days, events })).toEqual({
      line: 'deadline',
      title: inside,
    });
  });
});
