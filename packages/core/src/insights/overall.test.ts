import { overallTally } from './overall';
import { dsa, maths, os, snapshot } from './test-snapshots';

describe('STAT-F-001 overall card', () => {
  test('STAT-F-001 sums present, absent, no class and held over the subjects', () => {
    const withCancelled = snapshot({ ...maths, cancelled: 3 });
    expect(overallTally([dsa, os, withCancelled])).toEqual({
      present: 92,
      absent: 28,
      noClass: 3,
      held: 120,
      percent: (92 * 100) / 120,
    });
  });

  test('STAT-F-001 nothing held gives 0% (5.1 overallPercent)', () => {
    expect(overallTally([])).toEqual({ present: 0, absent: 0, noClass: 0, held: 0, percent: 0 });
    expect(overallTally([snapshot({ cancelled: 2 })]).percent).toBe(0);
  });
});
