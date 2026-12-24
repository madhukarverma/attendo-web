import { describe, expect, it } from 'vitest';
import { fingerSpeed } from './finger';

describe('9.8 how fast a finger lets go', () => {
  /** A finger that has rested, then moves 10 px every 10 ms, until 40 ms before now. */
  const path = [
    { at: 0, time: 0 },
    { at: 0, time: 900 },
    { at: 10, time: 910 },
    { at: 20, time: 920 },
    { at: 30, time: 930 },
  ];

  it('is its speed over the last tenth of a second', () => {
    expect(fingerSpeed(path, 930)).toBe(1000);
    // What came before doesn't count.
    expect(fingerSpeed(path, 1005)).toBeCloseTo(210.5, 1);
  });

  it("isn't fooled by a last event that repeats the place, as fingers do on lifting", () => {
    expect(fingerSpeed([...path, { at: 30, time: 940 }], 940)).toBe(750);
  });

  it('is below 0 for a finger on its way back', () => {
    expect(fingerSpeed([...path, { at: 0, time: 950 }, { at: -20, time: 960 }], 960)).toBeLessThan(
      0,
    );
  });

  it('is 0 once the finger has rested, and for a press that never moved', () => {
    expect(fingerSpeed(path, 1030)).toBe(0);
    expect(fingerSpeed([{ at: 5, time: 900 }], 960)).toBe(0);
    expect(fingerSpeed([{ at: 5, time: 900 }], 900)).toBe(0);
    expect(fingerSpeed([], 900)).toBe(0);
  });
});
