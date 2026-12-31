import { describe, expect, it } from 'vitest';
import {
  formatDate,
  formatDay,
  formatDayOfMonth,
  formatMonth,
  formatTime,
  formatWeekdayInitial,
  WEEKDAYS,
} from './dates';

describe('0.6 dates with a year', () => {
  it('0.6 reads d MMM yyyy in India Standard Time', () => {
    expect(formatDate(new Date('2027-01-04'))).toBe('4 Jan 2027');
    // 20:00 UTC on 16 Dec is already 17 Dec in India.
    expect(formatDate(new Date('2026-12-16T20:00:00Z'))).toBe('17 Dec 2026');
  });
});

describe('0.6 a calendar date without its year', () => {
  it('0.6 reads EEE, d MMM, and is the same day in every time zone', () => {
    expect(formatDay('2026-08-05')).toBe('Wed, 5 Aug');
    expect(formatDay('2027-01-04')).toBe('Mon, 4 Jan');
  });

  it('8.4 is a weekday’s initial and a number on the strip of days', () => {
    expect(formatWeekdayInitial('2026-08-05')).toBe('W');
    expect(formatDayOfMonth('2026-08-05')).toBe('5');
    expect(formatWeekdayInitial('2027-01-31')).toBe('S');
    expect(formatDayOfMonth('2027-01-31')).toBe('31');
  });

  it('8.4 names its month, with the year', () => {
    expect(formatMonth('2026-08-31')).toBe('August 2026');
    expect(formatMonth('2027-01-01')).toBe('January 2027');
  });
});

describe('0.6 the week', () => {
  it('0.6 starts on Monday', () => {
    expect(WEEKDAYS).toHaveLength(7);
    expect(WEEKDAYS[0]).toEqual({ short: 'Mon', name: 'Monday' });
    expect(WEEKDAYS[6]).toEqual({ short: 'Sun', name: 'Sunday' });
  });
});

describe('0.6 a time of day', () => {
  it.each([
    ['00:05', '12:05 AM'],
    ['09:00', '9:00 AM'],
    ['11:59', '11:59 AM'],
    ['12:00', '12:00 PM'],
    ['14:30', '2:30 PM'],
  ])('0.6 %s reads "%s"', (time, text) => {
    expect(formatTime(time)).toBe(text);
  });
});
