import { describe, expect, test } from 'vitest';
import {
  focusSummary,
  recentSessions,
  RECENT_SESSIONS_PAGE,
  type FocusSessionLike,
} from '../src/focus/summary';

const TODAY = '2026-09-15';

function session(date: string, overrides: Partial<FocusSessionLike> = {}): FocusSessionLike {
  return {
    date,
    startedAt: `${date}T04:00:00Z`,
    kind: 'focus',
    subjectId: null,
    actualSeconds: 1500,
    completed: true,
    ...overrides,
  };
}

describe('FOC-F-002 5.7 focus summary', () => {
  test('FOC-F-002 5.7 no sessions gives zeros and seven empty days', () => {
    const summary = focusSummary([], TODAY);
    expect(summary).toMatchObject({
      todayMinutes: 0,
      weekMinutes: 0,
      totalMinutes: 0,
      completedFocusSessions: 0,
      streakDays: 0,
      bySubject: [],
    });
    expect(summary.last7Days.map((day) => day.date)).toEqual([
      '2026-09-09',
      '2026-09-10',
      '2026-09-11',
      '2026-09-12',
      '2026-09-13',
      '2026-09-14',
      '2026-09-15',
    ]);
  });

  test('FOC-F-002 5.7 minutes are the integer division of the summed seconds by 60', () => {
    const rows = [session(TODAY, { actualSeconds: 90 }), session(TODAY, { actualSeconds: 90 })];
    expect(focusSummary(rows, TODAY).todayMinutes).toBe(3);
  });

  test('FOC-F-002 5.7 breaks do not count; saved stopped focus sessions do', () => {
    const rows = [
      session(TODAY, { kind: 'short_break', actualSeconds: 300 }),
      session(TODAY, { completed: false, actualSeconds: 600 }),
    ];
    const summary = focusSummary(rows, TODAY);
    expect(summary.todayMinutes).toBe(10);
    expect(summary.completedFocusSessions).toBe(0);
  });

  test('FOC-F-002 5.7 the week is the last 7 days including today; total is everything', () => {
    const rows = [
      session(TODAY),
      session('2026-09-09'),
      session('2026-09-08'),
      session('2026-01-01', { actualSeconds: -30 }),
    ];
    const summary = focusSummary(rows, TODAY);
    expect(summary.weekMinutes).toBe(50);
    expect(summary.totalMinutes).toBe(75);
    expect(summary.last7Days[0]).toEqual({ date: '2026-09-09', minutes: 25 });
    expect(summary.last7Days[6]).toEqual({ date: TODAY, minutes: 25 });
  });

  test('FOC-F-002 5.7 the streak ends today, or yesterday when there is none yet today', () => {
    const lastTwoDays = [session('2026-09-14'), session('2026-09-13'), session('2026-09-11')];
    expect(focusSummary(lastTwoDays, TODAY).streakDays).toBe(2);
    expect(focusSummary([session(TODAY), ...lastTwoDays], TODAY).streakDays).toBe(3);
    expect(focusSummary([session('2026-09-13')], TODAY).streakDays).toBe(0);
    expect(focusSummary([session(TODAY, { completed: false })], TODAY).streakDays).toBe(0);
  });

  test('FOC-F-002 5.7 minutes by subject: "General" for none, largest first, zeros dropped', () => {
    const rows = [
      session(TODAY, { subjectId: 'os', actualSeconds: 600 }),
      session(TODAY, { subjectId: 'dsa', actualSeconds: 1500 }),
      session(TODAY, { subjectId: null, actualSeconds: 600 }),
      session(TODAY, { subjectId: 'maths', actualSeconds: 30 }),
      session(TODAY, { subjectId: 'dbms', kind: 'long_break', actualSeconds: 900 }),
    ];
    expect(focusSummary(rows, TODAY).bySubject).toEqual([
      { subjectId: 'dsa', minutes: 25 },
      { subjectId: null, minutes: 10 },
      { subjectId: 'os', minutes: 10 },
    ]);
  });
});

describe('FOC-F-002 recent sessions', () => {
  test('FOC-F-002 newest first, 50 per page', () => {
    const rows = Array.from({ length: 60 }, (_, minute) =>
      session(TODAY, { startedAt: new Date(Date.UTC(2026, 8, 15, 4, minute)).toISOString() }),
    );
    const first = recentSessions(rows);
    expect(first).toHaveLength(RECENT_SESSIONS_PAGE);
    expect(first[0]?.startedAt).toBe('2026-09-15T04:59:00.000Z');
    expect(recentSessions(rows, 1)).toHaveLength(10);
  });
});
