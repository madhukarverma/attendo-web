import { describe, expect, it } from 'vitest';
import { aggregateCourse, bucketIndex, MIN_SHARERS } from './teacher-view';

describe('teacher view', () => {
  it('GRP-P-001 nothing is shown below 5 sharers', () => {
    expect(MIN_SHARERS).toBe(5);
    expect(aggregateCourse([], 75)).toEqual({ kind: 'not_enough' });
    expect(aggregateCourse([90, 80, 70, 60], 75)).toEqual({ kind: 'not_enough' });
  });

  it('GRP-P-001 the not-enough result carries no numbers at all', () => {
    expect(Object.keys(aggregateCourse([100, 100, 100, 100], 75))).toEqual(['kind']);
  });

  it('GRP-F-040 buckets are < 60, 60-70, 70-75, 75-85 and >= 85, each bound going up', () => {
    expect([0, 59.99, 60, 69.9, 70, 74.99, 75, 84.99, 85, 100].map(bucketIndex)).toEqual([
      0, 0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });

  it('GRP-F-040 a value a rounding error below a bound counts at the bound (EPSILON, 5.1)', () => {
    expect(bucketIndex(75 - 1e-12)).toBe(3);
  });

  it('GRP-F-040 aggregates sharers, average, buckets and the count below the minimum', () => {
    expect(aggregateCourse([50, 65, 72.5, 75, 80, 90], 75)).toEqual({
      kind: 'ok',
      sharers: 6,
      averagePercent: 72.083_333_333_333_33,
      buckets: [1, 1, 1, 2, 1],
      belowMinimum: 3,
    });
  });

  it('GRP-F-040 exactly 5 sharers is enough', () => {
    expect(aggregateCourse([80, 80, 80, 80, 80], 75)).toEqual({
      kind: 'ok',
      sharers: 5,
      averagePercent: 80,
      buckets: [0, 0, 0, 5, 0],
      belowMinimum: 0,
    });
  });

  it('ACAD-F-001 the minimum comes from the institution, not a fixed 75', () => {
    const result = aggregateCourse([60, 65, 70, 72, 90], 65);
    expect(result).toMatchObject({ belowMinimum: 1 });
  });
});
