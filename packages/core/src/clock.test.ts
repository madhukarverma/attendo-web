import { describe, expect, test } from 'vitest';
import { fixedClock, systemClock, TEST_NOW } from './clock';

// 2026-09-15T09:00:00+05:30 is 03:30 UTC.
const TEST_NOW_MS = Date.UTC(2026, 8, 15, 3, 30);

describe('14.3 Clock', () => {
  test('14.3 TEST_NOW is 2026-09-15T09:00:00+05:30', () => {
    expect(TEST_NOW).toBe('2026-09-15T09:00:00+05:30');
    expect(Date.parse(TEST_NOW)).toBe(TEST_NOW_MS);
  });

  test('14.3 fixedClock defaults to TEST_NOW', () => {
    expect(fixedClock().now().getTime()).toBe(TEST_NOW_MS);
  });

  test('14.3 fixedClock takes an ISO string, epoch milliseconds or a Date', () => {
    expect(fixedClock('2027-01-04T00:00:00+05:30').now().toISOString()).toBe(
      '2027-01-03T18:30:00.000Z',
    );
    expect(fixedClock(TEST_NOW_MS).now().getTime()).toBe(TEST_NOW_MS);
    expect(fixedClock(new Date(TEST_NOW_MS)).now().getTime()).toBe(TEST_NOW_MS);
  });

  test('14.3 fixedClock never moves, and a caller cannot change it', () => {
    const clock = fixedClock();
    const first = clock.now();
    first.setUTCFullYear(2000);
    expect(clock.now().getTime()).toBe(TEST_NOW_MS);
    expect(clock.now()).not.toBe(clock.now());
  });

  test('14.3 fixedClock rejects an invalid instant', () => {
    expect(() => fixedClock('not a date')).toThrow(RangeError);
    expect(() => fixedClock(Number.NaN)).toThrow(RangeError);
  });

  test('14.3 fixedClock rejects a string without Z or an offset (it would depend on the time zone)', () => {
    expect(() => fixedClock('2026-09-15T09:00:00')).toThrow(RangeError);
    expect(() => fixedClock('2026-09-15')).toThrow(RangeError);
    expect(fixedClock('2026-09-15T03:30:00Z').now().getTime()).toBe(TEST_NOW_MS);
    expect(fixedClock('2026-09-14T23:00:00-04:30').now().getTime()).toBe(TEST_NOW_MS);
  });

  test('14.3 systemClock reads the real time', () => {
    const before = Date.now();
    const now = systemClock.now().getTime();
    expect(now).toBeGreaterThanOrEqual(before);
    expect(now).toBeLessThanOrEqual(Date.now());
  });
});
