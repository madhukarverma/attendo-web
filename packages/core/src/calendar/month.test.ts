import { describe, expect, test } from 'vitest';
import { own, semesterOne, WEEKEND } from '../test-fixtures/calendar';
import { dayTint, kindsOn, monthWeeks } from './month';

describe("CAL-F-001 the month's days", () => {
  test('CAL-F-001 whole weeks from Monday, with the days of the months beside it', () => {
    const weeks = monthWeeks('2026-09-15');
    expect(weeks).toHaveLength(5);
    expect(weeks[0]?.slice(0, 2)).toEqual([
      { date: '2026-08-31', inMonth: false },
      { date: '2026-09-01', inMonth: true },
    ]);
    expect(weeks.at(-1)?.at(-1)).toEqual({ date: '2026-10-04', inMonth: false });
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  test.each([
    ['2027-02-28', 4, 28], // from a Monday to a Sunday
    ['2026-12-01', 5, 31], // into the next year
    ['2026-08-31', 6, 31], // from a Saturday
  ])('CAL-F-001 the month of %s has %i weeks', (date, weeks, days) => {
    const month = monthWeeks(date);
    expect(month).toHaveLength(weeks);
    expect(month.flat().filter(({ inMonth }) => inMonth)).toHaveLength(days);
  });
});

describe('CAL-F-001 tints and dots', () => {
  const college = { weekendDays: WEEKEND, events: semesterOne };

  test.each([
    ['2026-09-17', 'exam'],
    ['2026-09-26', 'holiday'], // Festember, on a Saturday
    ['2026-12-05', 'exam'], // on a Saturday too
    ['2026-09-19', 'weekend'],
    ['2026-08-13', 'classes_start'],
    ['2026-09-15', null],
  ])('CAL-F-001 the tint of %s: %s', (date, tint) => {
    expect(dayTint(date, college)).toBe(tint);
  });

  test('CAL-F-001 a day has one dot for each kind, the most important first', () => {
    const events = [
      own('deadline', 'Form', '2026-09-17'),
      own('exam', 'Quiz', '2026-09-17'),
      ...semesterOne,
    ];
    expect(kindsOn(events, '2026-09-17')).toEqual(['exam', 'deadline']);
    expect(kindsOn(events, '2026-09-15')).toEqual([]);
  });
});
