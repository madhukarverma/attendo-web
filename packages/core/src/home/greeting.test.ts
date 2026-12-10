import { describe, expect, test } from 'vitest';
import { greeting, greetingForHour } from './greeting';

describe('HOME-F-001 greeting by time of day', () => {
  test.each([
    [4, 'hi'],
    [5, 'morning'],
    [11, 'morning'],
    [12, 'afternoon'],
    [16, 'afternoon'],
    [17, 'evening'],
    [21, 'evening'],
    [22, 'hi'],
    [0, 'hi'],
  ] as const)('HOME-F-001 at %i:00 the greeting is "%s"', (hour, expected) => {
    expect(greetingForHour(hour)).toBe(expected);
  });

  test('HOME-F-001 uses the institution time zone, not the device clock', () => {
    // The 14.3 test clock, 2026-09-15 09:00 IST, is 03:30 UTC.
    const now = new Date('2026-09-15T09:00:00+05:30');
    expect(greeting(now, 'Asia/Kolkata')).toBe('morning');
    expect(greeting(now, 'UTC')).toBe('hi');
  });

  test('HOME-F-001 11:59 is still morning and 12:00 is afternoon', () => {
    expect(greeting(new Date('2026-09-15T11:59:59+05:30'), 'Asia/Kolkata')).toBe('morning');
    expect(greeting(new Date('2026-09-15T12:00:00+05:30'), 'Asia/Kolkata')).toBe('afternoon');
  });
});
