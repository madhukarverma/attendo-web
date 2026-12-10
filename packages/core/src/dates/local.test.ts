import { describe, expect, test } from 'vitest';
import { addDays, isIsoDate, localDate, wallClock } from './local';

describe('0.6 dates in the institution time zone', () => {
  test('0.6 today is the institution date, not the UTC date', () => {
    // 00:30 IST on 16 Sep is still 15 Sep in UTC.
    const instant = new Date('2026-09-16T00:30:00+05:30');
    expect(localDate(instant, 'Asia/Kolkata')).toBe('2026-09-16');
    expect(localDate(instant, 'UTC')).toBe('2026-09-15');
  });

  test('0.6 the wall clock uses 24-hour time, with midnight as 0', () => {
    expect(wallClock(new Date('2026-09-15T00:05:00+05:30'), 'Asia/Kolkata')).toEqual({
      date: '2026-09-15',
      hour: 0,
      minute: 5,
    });
  });

  test('0.6 isIsoDate accepts only real YYYY-MM-DD dates', () => {
    expect(isIsoDate('2026-09-15')).toBe(true);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('2026-02-29')).toBe(false);
    expect(isIsoDate('2026-9-15')).toBe(false);
    expect(isIsoDate('15/09/2026')).toBe(false);
  });

  test('0.6 addDays crosses months, years and leap days', () => {
    expect(addDays('2026-08-31', 1)).toBe('2026-09-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addDays('2026-09-15', -7)).toBe('2026-09-08');
  });

  test('0.6 addDays refuses a malformed date', () => {
    expect(() => addDays('2026-13-01', 1)).toThrow(RangeError);
  });
});
