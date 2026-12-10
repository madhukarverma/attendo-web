import { describe, expect, it } from 'vitest';
import { compareTimes, fromMinutes, isLocalTime, toMinutes } from './local-time';

describe('local times', () => {
  it('reads HH:mm and Postgres HH:mm:ss', () => {
    expect(toMinutes('00:00')).toBe(0);
    expect(toMinutes('09:30')).toBe(570);
    expect(toMinutes('23:59:59')).toBe(1439);
    expect(isLocalTime('24:00')).toBe(false);
    expect(isLocalTime('9:30')).toBe(false);
    expect(isLocalTime('09:60')).toBe(false);
    expect(() => toMinutes('noon')).toThrow(RangeError);
  });

  it('writes HH:mm', () => {
    expect(fromMinutes(0)).toBe('00:00');
    expect(fromMinutes(845)).toBe('14:05');
    expect(() => fromMinutes(1440)).toThrow(RangeError);
    expect(() => fromMinutes(-1)).toThrow(RangeError);
    expect(() => fromMinutes(1.5)).toThrow(RangeError);
  });

  it('compares times like a sort comparator', () => {
    expect(compareTimes('09:00', '10:00')).toBeLessThan(0);
    expect(compareTimes('10:00:00', '10:00')).toBe(0);
    expect(compareTimes('14:00', '10:00')).toBeGreaterThan(0);
  });
});
