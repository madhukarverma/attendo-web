import { describe, expect, test } from 'vitest';
import { marks } from '../test-fixtures/marks';
import { createSummaryMemo } from './memo';
import { summarize } from './summary';

const rules = { targetPercent: 75, lectureHours: 40 };

describe('PERF-N-016 summaries memoised by the version of their data', () => {
  test('PERF-N-016 the same numbers give the very same summary', () => {
    const summaryOf = createSummaryMemo();
    const first = summaryOf('dsa', marks(3, 1), rules);
    expect(first).toEqual(summarize(marks(3, 1), rules));
    expect(summaryOf('dsa', marks(3, 1), { ...rules })).toBe(first);
  });

  test('PERF-N-016 marking one subject leaves the others as they were', () => {
    const summaryOf = createSummaryMemo();
    const os = summaryOf('os', marks(5, 0), rules);
    summaryOf('dsa', marks(3, 1), rules);
    expect(summaryOf('dsa', marks(4, 1), rules)).toMatchObject({ present: 4, held: 5 });
    expect(summaryOf('os', marks(5, 0), rules)).toBe(os);
  });

  test('PERF-N-016 a change that keeps the number of marks is a new version', () => {
    const summaryOf = createSummaryMemo();
    summaryOf('dsa', marks(3, 1), rules);
    expect(summaryOf('dsa', marks(2, 2), rules)).toMatchObject({ present: 2, absent: 2 });
  });

  test('PERF-N-016 a new target or new lecture hours are a new version', () => {
    const summaryOf = createSummaryMemo();
    expect(summaryOf('dsa', marks(3, 1), rules)).toMatchObject({
      isOnTrack: true,
      lecturesLeft: 36,
    });
    const higher = { ...rules, targetPercent: 80 };
    expect(summaryOf('dsa', marks(3, 1), higher).isOnTrack).toBe(false);
    expect(summaryOf('dsa', marks(3, 1), { ...higher, lectureHours: 30 }).lecturesLeft).toBe(26);
  });
});
