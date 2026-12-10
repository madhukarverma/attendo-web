import { weeklyTrend, type TrendMark } from './trend';

// The July 2026 term starts on Thursday 13 Aug 2026; the test clock (14.3) is Tuesday 15 Sep 2026.
const termStart = '2026-08-13';
const today = '2026-09-15';

const marks: TrendMark[] = [
  { date: '2026-08-12', status: 'absent', sessions: 1 }, // before the term: ignored
  { date: '2026-08-13', status: 'cancelled', sessions: 1 }, // not held
  { date: '2026-08-18', status: 'present', sessions: 2 }, // a double class
  { date: '2026-08-25', status: 'absent', sessions: 1 },
  { date: '2026-09-08', status: 'present', sessions: 1 },
  { date: '2026-09-14', status: 'present', sessions: 1 },
  { date: '2026-09-16', status: 'present', sessions: 1 }, // after today: ignored
];

describe('5.10 weekly trend (INS-F-001)', () => {
  const points = weeklyTrend(marks, termStart, today);

  test('INS-F-001 one point per ISO week from the term start to today', () => {
    expect(points.map((point) => point.weekStart)).toEqual([
      '2026-08-10',
      '2026-08-17',
      '2026-08-24',
      '2026-08-31',
      '2026-09-07',
      '2026-09-14',
    ]);
  });

  test('INS-F-001 each point is the cumulative percent at the end of its week', () => {
    expect(points.map((point) => [point.present, point.held])).toEqual([
      [0, 0],
      [2, 2],
      [2, 3],
      [2, 3],
      [3, 4],
      [4, 5],
    ]);
    expect(points[1]?.percent).toBe(100);
    expect(points[2]?.percent).toBeCloseTo(200 / 3, 9);
    expect(points[3]?.percent).toBeCloseTo(200 / 3, 9);
    expect(points[4]?.percent).toBe(75);
    expect(points[5]?.percent).toBe(80);
  });

  test('INS-F-001 a week with nothing held yet is a gap, not 0% (plan D4)', () => {
    expect(points[0]?.percent).toBeNull();
  });

  test('INS-F-001 weeks end on Sunday, and the current week runs to today (plan D5)', () => {
    expect(points.map((point) => point.through)).toEqual([
      '2026-08-16',
      '2026-08-23',
      '2026-08-30',
      '2026-09-06',
      '2026-09-13',
      '2026-09-15',
    ]);
    expect(points.map((point) => point.current)).toEqual([false, false, false, false, false, true]);
  });

  test('INS-F-001 on the first day of term there is one point', () => {
    const first = weeklyTrend(marks, termStart, termStart);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ weekStart: '2026-08-10', through: '2026-08-13', held: 0 });
  });

  test('INS-F-001 before the term starts there are no points', () => {
    expect(weeklyTrend(marks, termStart, '2026-08-01')).toEqual([]);
  });

  test('INS-F-001 a subject with no marks has only gaps', () => {
    expect(weeklyTrend([], termStart, today).every((point) => point.percent === null)).toBe(true);
  });
});
