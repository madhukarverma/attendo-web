import { describe, expect, it } from 'vitest';
import { carriedAway, pulledTo } from './sheet-pull';

describe('9.6 pulling the sheet', () => {
  it('stays right under the finger on the way down, from wherever it was caught', () => {
    expect(pulledTo(0, 0.3)).toBe(0.3);
    expect(pulledTo(0.2, 0.3)).toBe(0.5);
    expect(pulledTo(0.5, -0.25)).toBe(0.25);
  });

  it('gives way less and less above its place', () => {
    // Apple's rubber band, for a tenth and the whole of its height.
    expect(pulledTo(0, -0.1)).toBeCloseTo(-0.052, 3);
    expect(pulledTo(0, -1)).toBeCloseTo(-0.355, 3);
    expect(pulledTo(0.1, -0.2)).toBeCloseTo(-0.052, 3);
  });

  it('leaves when it was pulled past its middle, or its speed carries it there', () => {
    expect(carriedAway(0.51, 0)).toBe(true);
    expect(carriedAway(0.5, 0)).toBe(false);
    expect(carriedAway(0.1, 1)).toBe(true);
    expect(carriedAway(0.1, 0.5)).toBe(false);
  });

  it('stays when the finger was on its way back up', () => {
    expect(carriedAway(0.7, -1)).toBe(false);
  });
});
