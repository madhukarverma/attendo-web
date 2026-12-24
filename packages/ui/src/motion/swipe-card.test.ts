import { describe, expect, it } from 'vitest';
import { arc, GONE, leanBack, tilt } from './swipe-card';

describe('MOT-U-003 a swiped card turns and flies along an arc', () => {
  it('MOT-U-003 turns with how far across it is, up to 14° at its own edge', () => {
    expect(tilt(0)).toBe(0);
    expect(tilt(0.25)).toBe(7);
    expect(tilt(-0.25)).toBe(-7);
    expect(tilt(0.5)).toBe(14);
    expect(tilt(1.2)).toBe(14);
    expect(tilt(-3)).toBe(-14);
  });

  it('MOT-U-003 leaves in the way it was going, and bends to where it ends', () => {
    const line = arc(
      { along: 0.3, across: -0.1 },
      { along: 4, across: -1 },
      { along: 1.2, across: 0.2 },
    );
    expect(line(0.3)).toBe(-0.1);
    // At first a quarter as far up as along, as it was going.
    expect((line(0.301) - line(0.3)) / 0.001).toBeCloseTo(-0.25, 2);
    expect(line(1.2)).toBeCloseTo(0.2);
    // Below the straight line between the two all the way: an arc, not a line.
    for (const along of [0.5, 0.75, 1]) {
      expect(line(along)).toBeLessThan(-0.1 + ((along - 0.3) / 0.9) * 0.3);
    }
  });

  it('MOT-U-003 from rest, or sent back the way it came, it sets off straight along', () => {
    for (const speed of [
      { along: 0, across: 0 },
      { along: 2, across: 5 },
    ]) {
      const line = arc({ along: 0, across: 0 }, speed, { along: -1.2, across: 0.2 });
      expect(line(-0.001)).toBeCloseTo(0, 5);
      expect(line(-0.6)).toBeCloseTo(0.05);
      expect(line(-1.2)).toBeCloseTo(0.2);
    }
  });

  it('MOT-U-003 never sets off steeper than 45°, whichever way it goes', () => {
    const up = arc(
      { along: 0, across: 0 },
      { along: -1, across: 30 },
      { along: -1.2, across: 0.2 },
    );
    expect(up(-0.001)).toBeCloseTo(0.001, 4);
    const down = arc(
      { along: 0, across: 0 },
      { along: 1, across: 30 },
      { along: 1.2, across: 0.2 },
    );
    expect(down(0.001)).toBeCloseTo(0.001, 4);
  });

  it('MOT-U-003 stays on its way when a spring goes too far at its end, however short that is', () => {
    const line = arc(
      { along: 1.19, across: -0.5 },
      { along: 4, across: -4 },
      { along: 1.2, across: 0.2 },
    );
    expect(line(1.18)).toBe(-0.5);
    expect(line(1.2)).toBeCloseTo(0.2);
    expect(line(1.35)).toBeCloseTo(0.2);
  });

  it('MOT-U-003 sideways it ends past the edge of a phone', () => {
    // A card 358 px wide on a 390 px screen, turned by 14°, is out of sight from 410 px on.
    expect(GONE.right.x * 358).toBeGreaterThan(410);
    expect(GONE.left.x).toBe(-GONE.right.x);
  });
});

describe('MOT-U-004 anticipation', () => {
  it('MOT-U-004 leans up to 2° against the way it is pulled, for the first 8 px', () => {
    expect(leanBack(0)).toBeCloseTo(0);
    expect(leanBack(4)).toBeCloseTo(-2);
    expect(leanBack(-4)).toBeCloseTo(2);
    expect(leanBack(7.9)).toBeCloseTo(-0.08, 2);
    expect(leanBack(8)).toBe(0);
    expect(leanBack(-60)).toBe(0);
  });
});
