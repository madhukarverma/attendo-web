import { describe, expect, test } from 'vitest';
import { CONCENTRIC_FLOOR, RADIUS_SCALE, innerRadius } from './concentric';

describe('DS-U-001 concentric radius', () => {
  test('DS-U-001 the spec example: a 24 px card with 16 px padding gives 6', () => {
    expect(innerRadius(24, 16)).toBe(6);
  });

  test.each([
    [32, 16, 16],
    [32, 8, 24],
    [32, 0, 32],
    [24, 8, 16],
    [24, 14, 10],
    [16, 6, 10],
    [16, 4, 10],
    [10, 4, 6],
    [10, 6, 4],
    [16, 16, 4],
    [6, 8, 4],
    [40, 4, 32],
  ])('DS-U-001 outer %i with padding %i gives %i', (outer, padding, expected) => {
    expect(innerRadius(outer, padding)).toBe(expected);
  });

  test('DS-U-001 the result is always on the scale or the floor, never above outer - padding', () => {
    const allowed = new Set<number>([CONCENTRIC_FLOOR, ...RADIUS_SCALE]);
    for (const outer of RADIUS_SCALE) {
      for (const padding of [0, 4, 8, 12, 16, 24, 32, 48, 64]) {
        const inner = innerRadius(outer, padding);
        expect(allowed.has(inner)).toBe(true);
        expect(inner).toBeLessThanOrEqual(Math.max(CONCENTRIC_FLOOR, outer - padding));
      }
    }
  });

  test.each([
    [-1, 0],
    [16, -4],
    [Number.NaN, 4],
    [16, Number.POSITIVE_INFINITY],
  ])('DS-U-001 rejects outer %d with padding %d', (outer, padding) => {
    expect(() => innerRadius(outer, padding)).toThrow(RangeError);
  });
});
