import { describe, expect, test } from 'vitest';
import { fixedClock } from '../clock';
import {
  addDays,
  assertIsoDate,
  daysBetween,
  isIsoDate,
  isLocalTime,
  isoWeekday,
  isWeekend,
  localDate,
  localTime,
  wallClock,
} from './local';

describe('0.6 the date and time in the college time zone', () => {
  test('0.6 the day changes at midnight there, not at midnight UTC', () => {
    // 18:30 UTC is midnight in Asia/Kolkata.
    const before = new Date('2026-09-14T18:29:59Z');
    const after = new Date('2026-09-14T18:30:00Z');
    expect(localDate(before, 'Asia/Kolkata')).toBe('2026-09-14');
    expect(localDate(after, 'Asia/Kolkata')).toBe('2026-09-15');
    expect(localDate(after, 'UTC')).toBe('2026-09-14');
  });

  test('0.6 today comes from the Clock', () => {
    expect(localDate(fixedClock().now(), 'Asia/Kolkata')).toBe('2026-09-15');
  });

  test('0.6 the clock on the wall counts from 0 to 23 hours', () => {
    expect(wallClock(new Date('2026-09-15T00:05:00+05:30'), 'Asia/Kolkata')).toEqual({
      date: '2026-09-15',
      hour: 0,
      minute: 5,
    });
    expect(wallClock(new Date('2026-09-15T23:59:59+05:30'), 'Asia/Kolkata')).toEqual({
      date: '2026-09-15',
      hour: 23,
      minute: 59,
    });
  });

  test('0.6 the time now is written as the timetable has its times', () => {
    expect(localTime(fixedClock().now(), 'Asia/Kolkata')).toBe('09:00');
    expect(localTime(fixedClock().now(), 'UTC')).toBe('03:30');
    expect(localTime(new Date('2026-09-15T00:05:59+05:30'), 'Asia/Kolkata')).toBe('00:05');
  });
});

describe('5.4 times of the day', () => {
  test.each(['00:00', '09:05', '23:59'])('5.4 %s is one', (value) => {
    expect(isLocalTime(value)).toBe(true);
  });

  test.each(['24:00', '9:05', '09:60', '09:05:00', '9 AM', ''])('5.4 "%s" is not one', (value) => {
    expect(isLocalTime(value)).toBe(false);
  });
});

describe('0.6 ISO dates', () => {
  test.each(['2026-09-15', '2028-02-29'])('0.6 %s is one', (value) => {
    expect(isIsoDate(value)).toBe(true);
    expect(() => {
      assertIsoDate(value);
    }).not.toThrow();
  });

  test.each([
    '2026-02-29',
    '2026-13-01',
    '2026-00-10',
    '2026-9-15',
    '15/09/2026',
    '2026-09-15T09:00',
    '',
  ])('0.6 "%s" is not one', (value) => {
    expect(isIsoDate(value)).toBe(false);
    expect(() => {
      assertIsoDate(value);
    }).toThrow(RangeError);
  });

  test('0.6 days are added across months, years and leap days', () => {
    expect(addDays('2026-08-31', 1)).toBe('2026-09-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-09-15', -45)).toBe('2026-08-01');
  });

  test('0.6 the days between two dates are whole, across months, years and leap days', () => {
    expect(daysBetween('2026-08-13', '2026-11-25')).toBe(104);
    expect(daysBetween('2028-02-28', '2028-03-01')).toBe(2);
    expect(daysBetween('2027-01-04', '2026-12-17')).toBe(-18);
    expect(daysBetween('2026-09-15', '2026-09-15')).toBe(0);
  });

  test('0.6 counting with something that is not a date throws', () => {
    expect(() => addDays('2026-13-01', 1)).toThrow(RangeError);
    expect(() => daysBetween('2026-13-01', '2026-09-15')).toThrow(RangeError);
    expect(() => daysBetween('2026-09-15', '')).toThrow(RangeError);
  });
});

describe('5.4 and 5.5 the days of the week', () => {
  test('5.4 they count from 1 for Monday to 7 for Sunday', () => {
    expect(isoWeekday('2027-01-04')).toBe(1);
    expect(isoWeekday('2026-09-15')).toBe(2);
    expect(isoWeekday('2026-08-15')).toBe(6);
    expect(isoWeekday('2026-08-16')).toBe(7);
  });

  test("5.5 it is the college's own days, 1 for Monday to 7 for Sunday", () => {
    const week = [14, 15, 16, 17, 18, 19, 20].map((day) => `2026-09-${String(day)}`);
    expect(week.filter((date) => isWeekend(date, [6, 7]))).toEqual(['2026-09-19', '2026-09-20']);
    expect(week.filter((date) => isWeekend(date, [5]))).toEqual(['2026-09-18']);
    expect(week.filter((date) => isWeekend(date, []))).toEqual([]);
  });
});
