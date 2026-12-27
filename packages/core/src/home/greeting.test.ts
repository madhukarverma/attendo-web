import { describe, expect, test } from 'vitest';
import { fixedClock } from '../clock';
import { greeting } from './greeting';

const COLLEGE = 'Asia/Kolkata';

describe('HOME-F-001 the greeting by the time of day', () => {
  test.each([
    ['04:59:59', 'hi'],
    ['05:00:00', 'morning'],
    ['11:59:59', 'morning'],
    ['12:00:00', 'afternoon'],
    ['16:59:59', 'afternoon'],
    ['17:00:00', 'evening'],
    ['21:59:59', 'evening'],
    ['22:00:00', 'hi'],
    ['00:00:00', 'hi'],
  ])('HOME-F-001 at %s it is "%s"', (time, expected) => {
    expect(greeting(new Date(`2026-09-15T${time}+05:30`), COLLEGE)).toBe(expected);
  });

  test("HOME-F-001 the time is the college's, not the device's", () => {
    // 09:00 in India is 03:30 in UTC.
    const now = fixedClock().now();
    expect(greeting(now, COLLEGE)).toBe('morning');
    expect(greeting(now, 'UTC')).toBe('hi');
  });
});
