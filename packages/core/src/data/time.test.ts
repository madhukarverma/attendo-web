import { describe, expect, test } from 'vitest';
import { localDate, nextDailyTime } from './time';

const IST = 'Asia/Kolkata';

describe('0.6 dates in the institution time zone', () => {
  test('0.6 the local date follows the zone, not UTC', () => {
    expect(localDate(new Date('2026-09-14T19:00:00Z'), IST)).toBe('2026-09-15');
    expect(localDate(new Date('2026-09-14T18:29:59Z'), IST)).toBe('2026-09-14');
    expect(localDate(new Date('2026-09-14T19:00:00Z'), 'UTC')).toBe('2026-09-14');
  });

  test('4.3 the next 03:00 IST later the same day', () => {
    const after = new Date('2026-09-14T20:00:00Z'); // 01:30 IST on 15 Sep
    expect(nextDailyTime(after, { hour: 3, minute: 0, timeZone: IST }).toISOString()).toBe(
      '2026-09-14T21:30:00.000Z',
    );
  });

  test('4.3 the next 03:00 IST is tomorrow once today has passed', () => {
    const after = new Date('2026-09-15T03:30:00Z'); // 09:00 IST on 15 Sep
    expect(nextDailyTime(after, { hour: 3, minute: 0, timeZone: IST }).toISOString()).toBe(
      '2026-09-15T21:30:00.000Z',
    );
  });

  test('4.3 exactly 03:00 counts as the next run', () => {
    const at = new Date('2026-09-14T21:30:00Z');
    expect(nextDailyTime(at, { hour: 3, minute: 0, timeZone: IST }).getTime()).toBe(at.getTime());
  });

  test('4.3 the next day rolls over a month end', () => {
    const after = new Date('2026-12-31T12:00:00Z');
    expect(nextDailyTime(after, { hour: 3, minute: 0, timeZone: IST }).toISOString()).toBe(
      '2026-12-31T21:30:00.000Z',
    );
  });

  test('ACAD-F-001 zones with daylight saving time are handled on change days', () => {
    const london = { hour: 3, minute: 0, timeZone: 'Europe/London' };
    // Clocks go forward at 01:00 UTC on 29 Mar 2026: 03:00 BST is 02:00 UTC.
    expect(nextDailyTime(new Date('2026-03-29T00:30:00Z'), london).toISOString()).toBe(
      '2026-03-29T02:00:00.000Z',
    );
    // Clocks go back at 01:00 UTC on 25 Oct 2026: 03:00 GMT is 03:00 UTC.
    expect(nextDailyTime(new Date('2026-10-25T00:00:00Z'), london).toISOString()).toBe(
      '2026-10-25T03:00:00.000Z',
    );
  });
});
