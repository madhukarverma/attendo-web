import { describe, expect, it } from 'vitest';
import { monthGrid } from './month-grid';

describe('CAL-F-001 month grid', () => {
  it('CAL-F-001 starts weeks on Monday and pads with the neighbouring months', () => {
    const september = monthGrid(2026, 9);
    expect(september).toHaveLength(5);
    expect(september[0]?.[0]).toEqual({ date: '2026-08-31', inMonth: false });
    expect(september[0]?.[1]).toEqual({ date: '2026-09-01', inMonth: true });
    expect(september[4]?.[6]).toEqual({ date: '2026-10-04', inMonth: false });
  });

  it('CAL-F-001 has 4 to 6 rows', () => {
    expect(monthGrid(2027, 2)).toHaveLength(4); // 1 Feb 2027 is a Monday
    expect(monthGrid(2026, 8)).toHaveLength(6); // 1 Aug 2026 is a Saturday
    expect(
      monthGrid(2026, 8)
        .flat()
        .filter((cell) => cell.inMonth),
    ).toHaveLength(31);
  });

  it('refuses a month outside 1 to 12', () => {
    expect(() => monthGrid(2026, 0)).toThrow(RangeError);
    expect(() => monthGrid(2026, 13)).toThrow(RangeError);
  });
});
