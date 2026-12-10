import { describe, expect, test } from 'vitest';
import {
  addDays,
  daysBetween,
  isLocalDate,
  isoWeekday,
  localDateAt,
  weekOf,
} from '../src/tasks/local-date';

// Spec 14.3 fixed test clock: Tuesday 15 Sep 2026, 09:00 in Asia/Kolkata.
const TEST_NOW = Date.parse('2026-09-15T09:00:00+05:30');

describe('5.8 local dates', () => {
  test('5.8 isLocalDate accepts real yyyy-MM-dd dates only', () => {
    expect(isLocalDate('2026-09-15')).toBe(true);
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2026-13-01')).toBe(false);
    expect(isLocalDate('2026-9-15')).toBe(false);
    expect(isLocalDate('15/09/2026')).toBe(false);
  });

  test('5.8 addDays crosses months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-09-15', 0)).toBe('2026-09-15');
  });

  test('5.8 addDays refuses a malformed date', () => {
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
  });

  test('5.8 daysBetween counts whole days in either direction', () => {
    expect(daysBetween('2026-09-01', '2026-09-15')).toBe(14);
    expect(daysBetween('2026-09-15', '2026-09-01')).toBe(-14);
  });

  test('0.6 isoWeekday numbers Monday 1 to Sunday 7', () => {
    expect(isoWeekday('2026-09-14')).toBe(1);
    expect(isoWeekday('2026-09-15')).toBe(2);
    expect(isoWeekday('2026-09-20')).toBe(7);
    expect(isoWeekday('1969-12-29')).toBe(1);
  });

  test('0.6 weekOf runs Monday to Sunday', () => {
    const week = ['2026-09-14', '2026-09-15', '2026-09-16', '2026-09-17'];
    week.push('2026-09-18', '2026-09-19', '2026-09-20');
    expect(weekOf('2026-09-15')).toEqual(week);
    expect(weekOf('2026-09-20')).toEqual(week);
    expect(weekOf('2026-09-14')).toEqual(week);
  });

  test('0.6 localDateAt uses the institution time zone, not UTC', () => {
    expect(localDateAt(TEST_NOW, 'Asia/Kolkata')).toBe('2026-09-15');
    const halfPastMidnightIst = Date.parse('2026-09-14T19:00:00Z');
    expect(localDateAt(halfPastMidnightIst, 'Asia/Kolkata')).toBe('2026-09-15');
    expect(localDateAt(halfPastMidnightIst, 'UTC')).toBe('2026-09-14');
  });
});
