import { describe, expect, test, vi } from 'vitest';
import { createVersionedMemo } from './memo';

describe('PERF-N-016 summaries memoised by data version', () => {
  test('PERF-N-016 the same version reuses the value without recomputing', () => {
    const memo = createVersionedMemo<string, number>();
    const compute = vi.fn(() => 42);
    expect(memo.get('dsa', 1, compute)).toBe(42);
    expect(memo.get('dsa', 1, compute)).toBe(42);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  test('PERF-N-016 a new version recomputes only that key', () => {
    const memo = createVersionedMemo<string, number>();
    memo.get('dsa', 1, () => 1);
    memo.get('os', 1, () => 10);
    expect(memo.get('dsa', 2, () => 2)).toBe(2);
    expect(memo.get('os', 1, () => 99)).toBe(10);
  });

  test('PERF-N-016 clear drops one key or everything', () => {
    const memo = createVersionedMemo<string, number>();
    memo.get('dsa', 1, () => 1);
    memo.get('os', 1, () => 10);
    memo.clear('dsa');
    expect(memo.get('dsa', 1, () => 2)).toBe(2);
    expect(memo.get('os', 1, () => 99)).toBe(10);
    memo.clear();
    expect(memo.get('os', 1, () => 11)).toBe(11);
  });
});
