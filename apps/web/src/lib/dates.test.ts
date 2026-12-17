import { describe, expect, it } from 'vitest';
import { formatDate } from './dates';

describe('0.6 dates with a year', () => {
  it('0.6 reads d MMM yyyy in India Standard Time', () => {
    expect(formatDate(new Date('2027-01-04'))).toBe('4 Jan 2027');
    // 20:00 UTC on 16 Dec is already 17 Dec in India.
    expect(formatDate(new Date('2026-12-16T20:00:00Z'))).toBe('17 Dec 2026');
  });
});
