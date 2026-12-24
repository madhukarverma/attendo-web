import { describe, expect, it } from 'vitest';
import { fingerSpeed } from './finger';

describe('9.8 how fast a finger lets go', () => {
  const at = (x: number, time: number, y = 0) => ({ x, y, time });
  /** A finger that has rested, then moves 10 px every 10 ms, until 40 ms before now. */
  const path = [at(0, 0), at(0, 900), at(10, 910), at(20, 920), at(30, 930)];

  it('is its speed over the last tenth of a second', () => {
    expect(fingerSpeed(path, 930).x).toBe(1000);
    // What came before doesn't count.
    expect(fingerSpeed(path, 1005).x).toBeCloseTo(210.5, 1);
  });

  it('is across and down at once', () => {
    expect(fingerSpeed([at(0, 900), at(-20, 920, 40)], 920)).toEqual({ x: -1000, y: 2000 });
  });

  it("isn't fooled by a last event that repeats the place, as fingers do on lifting", () => {
    expect(fingerSpeed([...path, at(30, 940)], 940).x).toBe(750);
  });

  it('is below 0 for a finger on its way back', () => {
    expect(fingerSpeed([...path, at(0, 950), at(-20, 960)], 960).x).toBeLessThan(0);
  });

  it('is 0 once the finger has rested, and for a press that never moved', () => {
    const still = { x: 0, y: 0 };
    expect(fingerSpeed(path, 1030)).toEqual(still);
    expect(fingerSpeed([at(5, 900)], 960)).toEqual(still);
    expect(fingerSpeed([at(5, 900)], 900)).toEqual(still);
    expect(fingerSpeed([], 900)).toEqual(still);
  });
});
