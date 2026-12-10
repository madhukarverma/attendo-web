import { describe, expect, it } from 'vitest';
import { TEST_NOW } from '../test-support/seed';
import { toZoned, zonedToUtc } from './zoned';

describe('time zones (spec 0.6: the institution time zone)', () => {
  it('reads the wall clock of the fixed test clock in Asia/Kolkata', () => {
    expect(toZoned(TEST_NOW, 'Asia/Kolkata')).toEqual({ date: '2026-09-15', time: '09:00' });
    expect(toZoned(TEST_NOW, 'UTC')).toEqual({ date: '2026-09-15', time: '03:30' });
  });

  it('crosses midnight', () => {
    const lateUtc = new Date('2026-12-31T20:00:00Z');
    expect(toZoned(lateUtc, 'Asia/Kolkata')).toEqual({ date: '2027-01-01', time: '01:30' });
  });

  it('turns IST wall-clock times into UTC instants', () => {
    expect(zonedToUtc('2026-09-15', '09:00', 'Asia/Kolkata').toISOString()).toBe(
      '2026-09-15T03:30:00.000Z',
    );
    expect(zonedToUtc('2027-01-01', '01:30', 'Asia/Kolkata').toISOString()).toBe(
      '2026-12-31T20:00:00.000Z',
    );
  });

  it('ACAD-F-001 assumes no zone: works on both sides of a daylight-saving change', () => {
    expect(zonedToUtc('2027-01-15', '09:00', 'America/New_York').toISOString()).toBe(
      '2027-01-15T14:00:00.000Z',
    );
    expect(zonedToUtc('2027-07-15', '09:00', 'America/New_York').toISOString()).toBe(
      '2027-07-15T13:00:00.000Z',
    );
    // 02:30 doesn't exist on 14 Mar 2027 in New York; the result is a real instant an hour away.
    const skipped = zonedToUtc('2027-03-14', '02:30', 'America/New_York');
    expect(['01:30', '03:30']).toContain(toZoned(skipped, 'America/New_York').time);
  });
});
