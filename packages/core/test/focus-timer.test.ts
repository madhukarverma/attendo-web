import { describe, expect, test } from 'vitest';
import { FOCUS_SETTINGS_DEFAULTS, type FocusSettings } from '../src/focus/settings';
import {
  applySettings,
  chooseSubject,
  clockText,
  cyclePosition,
  initialTimerState,
  pauseTimer,
  remainingMs,
  resetTimer,
  restoreTimerState,
  settleTimer,
  skipTimer,
  startTimer,
  timerProgress,
  timerStatus,
  upNext,
  type TimerContext,
  type TimerState,
} from '../src/focus/timer';

// Spec 14.3 fixed test clock: Tuesday 15 Sep 2026, 09:00 in Asia/Kolkata.
const TEST_NOW = Date.parse('2026-09-15T09:00:00+05:30');
const MINUTE = 60_000;
const settings: FocusSettings = { ...FOCUS_SETTINGS_DEFAULTS };

function at(minutes: number, overrides: Partial<FocusSettings> = {}): TimerContext {
  return {
    now: TEST_NOW + minutes * MINUTE,
    timeZone: 'Asia/Kolkata',
    settings: { ...settings, ...overrides },
  };
}

function started(state: TimerState = initialTimerState(settings)): TimerState {
  return startTimer(state, at(0)).state;
}

describe('5.7 clock text and remaining time', () => {
  test('FOC-F-001 5.7 mm:ss rounds up to the whole second: 25:00 at the start, never 24:59', () => {
    expect(clockText(25 * MINUTE)).toBe('25:00');
    expect(clockText(25 * MINUTE - 999)).toBe('25:00');
    expect(clockText(25 * MINUTE - 1000)).toBe('24:59');
    expect(clockText(90 * MINUTE)).toBe('90:00');
    expect(clockText(1)).toBe('00:01');
    expect(clockText(0)).toBe('00:00');
    expect(clockText(-5000)).toBe('00:00');
  });

  test('FOC-F-001 5.7 a new timer is an idle 25 minute focus session', () => {
    const state = initialTimerState(settings);
    expect(timerStatus(state)).toBe('idle');
    expect(state.kind).toBe('focus');
    expect(clockText(remainingMs(state, TEST_NOW))).toBe('25:00');
    expect(timerProgress(state, TEST_NOW)).toBe(0);
  });

  test('FOC-F-001 5.7 remaining time comes from the wall clock, not from ticks', () => {
    const state = started();
    expect(timerStatus(state)).toBe('running');
    expect(clockText(remainingMs(state, at(10).now))).toBe('15:00');
    expect(timerProgress(state, at(10).now)).toBeCloseTo(0.4);
    expect(remainingMs(state, at(-1).now)).toBe(25 * MINUTE); // the device clock moved back
  });

  test('FOC-F-001 5.7 pause keeps the time left; resume continues from it', () => {
    const paused = pauseTimer(started(), at(5)).state;
    expect(timerStatus(paused)).toBe('paused');
    expect(clockText(remainingMs(paused, at(19).now))).toBe('20:00');
    const resumed = startTimer(paused, at(20)).state;
    expect(clockText(remainingMs(resumed, at(30).now))).toBe('10:00');
    expect(resumed.sessionStartedAt).toBe(TEST_NOW);
  });

  test('FOC-F-001 start while running and pause while idle change nothing', () => {
    const running = started();
    expect(startTimer(running, at(3)).state).toEqual(running);
    const idle = initialTimerState(settings);
    expect(pauseTimer(idle, at(3))).toEqual({ state: idle, records: [] });
  });

  test('FOC-F-001 an odd zero-length state shows a full dial', () => {
    expect(timerProgress({ ...initialTimerState(settings), plannedSeconds: 0 }, TEST_NOW)).toBe(1);
  });
});

describe('5.7 completing sessions and the long break cycle', () => {
  test('FOC-F-001 5.7 reaching zero saves a completed record and moves to a short break', () => {
    const { state, records } = settleTimer(chooseSubject(started(), 'dsa'), at(25));
    expect(records).toEqual([
      {
        date: '2026-09-15',
        startedAt: '2026-09-15T03:30:00.000Z',
        kind: 'focus',
        subjectId: 'dsa',
        plannedSeconds: 1500,
        actualSeconds: 1500,
        completed: true,
      },
    ]);
    expect(state).toMatchObject({ kind: 'short_break', completedFocusCount: 1, subjectId: 'dsa' });
    expect(timerStatus(state)).toBe('idle');
    expect(settleTimer(started(), at(24.9)).records).toEqual([]);
  });

  test('FOC-F-001 5.7 a long break follows every 4th completed focus, then the cycle restarts', () => {
    let state = initialTimerState(settings);
    const kinds: string[] = [];
    let minute = 0;
    for (let session = 0; session < 9; session += 1) {
      state = startTimer(state, at(minute)).state;
      minute += state.plannedSeconds / 60;
      state = settleTimer(state, at(minute)).state;
      kinds.push(`${state.kind}:${String(state.completedFocusCount)}`);
    }
    expect(kinds).toEqual([
      'short_break:1',
      'focus:1',
      'short_break:2',
      'focus:2',
      'short_break:3',
      'focus:3',
      'long_break:4',
      'focus:0',
      'short_break:1',
    ]);
  });

  test('FOC-F-001 5.7 auto_start_breaks starts the break when focus ends', () => {
    const auto = { auto_start_breaks: true };
    const { state, records } = settleTimer(started(), at(27, auto));
    expect(records).toHaveLength(1);
    expect(state.kind).toBe('short_break');
    expect(timerStatus(state)).toBe('running');
    expect(clockText(remainingMs(state, at(27).now))).toBe('03:00');
  });

  test('FOC-F-001 5.7 sessions that ended while the tab was closed are all saved', () => {
    const { state, records } = settleTimer(started(), at(120, { auto_start_breaks: true }));
    expect(records.map((row) => [row.kind, row.startedAt, row.completed])).toEqual([
      ['focus', '2026-09-15T03:30:00.000Z', true],
      ['short_break', '2026-09-15T03:55:00.000Z', true],
    ]);
    expect(state).toMatchObject({ kind: 'focus', completedFocusCount: 1, startedAt: null });
  });

  test('FOC-F-001 5.7 the record date is the local date the session started', () => {
    const lateNight = Date.parse('2026-09-16T00:10:00+05:30');
    const state = startTimer(initialTimerState(settings), { ...at(0), now: lateNight }).state;
    const { records } = settleTimer(state, { ...at(0), now: lateNight + 25 * MINUTE });
    expect(records[0]?.date).toBe('2026-09-16');
  });
});

describe('5.7 reset and skip', () => {
  test('FOC-F-001 5.7 reset before a minute saves nothing and starts the kind again', () => {
    const { state, records } = resetTimer(started(), at(0.9));
    expect(records).toEqual([]);
    expect(timerStatus(state)).toBe('idle');
    expect(state.kind).toBe('focus');
  });

  test('FOC-F-001 5.7 reset after a minute saves a stopped session', () => {
    const paused = pauseTimer(started(), at(7.5)).state;
    const { state, records } = resetTimer(paused, at(30));
    expect(records).toEqual([
      expect.objectContaining({ kind: 'focus', actualSeconds: 450, completed: false }),
    ]);
    expect(state.completedFocusCount).toBe(0);
    expect(clockText(remainingMs(state, at(30).now))).toBe('25:00');
  });

  test('FOC-F-001 reset when idle only applies new lengths', () => {
    const { state, records } = resetTimer(initialTimerState(settings), at(0, { focus: 50 }));
    expect(records).toEqual([]);
    expect(state.plannedSeconds).toBe(3000);
  });

  test('FOC-F-001 5.7 skip saves a stopped focus and moves to a break without counting it', () => {
    const { state, records } = skipTimer(started(), at(2));
    expect(records).toEqual([
      expect.objectContaining({ kind: 'focus', actualSeconds: 120, completed: false }),
    ]);
    expect(state).toMatchObject({ kind: 'short_break', completedFocusCount: 0, startedAt: null });
  });

  test('FOC-F-001 skipping a break goes back to focus; a long break restarts the cycle', () => {
    const shortBreak = { ...initialTimerState(settings), kind: 'short_break' as const };
    expect(skipTimer({ ...shortBreak, completedFocusCount: 2 }, at(0)).state).toMatchObject({
      kind: 'focus',
      completedFocusCount: 2,
    });
    const longBreak = { ...initialTimerState(settings), kind: 'long_break' as const };
    expect(skipTimer({ ...longBreak, completedFocusCount: 4 }, at(0)).state).toMatchObject({
      kind: 'focus',
      completedFocusCount: 0,
      plannedSeconds: 1500,
    });
  });

  test('FOC-F-001 skipping an idle focus saves nothing; with auto start the break begins', () => {
    const { state, records } = skipTimer(
      initialTimerState(settings),
      at(0, { auto_start_breaks: true }),
    );
    expect(records).toEqual([]);
    expect(state.kind).toBe('short_break');
    expect(timerStatus(state)).toBe('running');
  });
});

describe('FOC-F-001 indicators and settings', () => {
  test('FOC-F-001 "1 of 4 before a long break" and the Up next card', () => {
    const fresh = initialTimerState(settings);
    expect(cyclePosition(fresh, settings)).toEqual({ position: 1, of: 4 });
    expect(upNext(fresh, settings)).toEqual({ kind: 'short_break', minutes: 5 });
    const fourth = { ...fresh, completedFocusCount: 3 };
    expect(cyclePosition(fourth, settings)).toEqual({ position: 4, of: 4 });
    expect(upNext(fourth, settings)).toEqual({ kind: 'long_break', minutes: 15 });
    const longBreak = { ...fresh, kind: 'long_break' as const, completedFocusCount: 4 };
    expect(cyclePosition(longBreak, settings)).toEqual({ position: 4, of: 4 });
    expect(upNext(longBreak, settings)).toEqual({ kind: 'focus', minutes: 25 });
  });

  test('FOC-F-001 new settings change an idle session only', () => {
    const longer = { ...settings, focus: 45 };
    expect(applySettings(initialTimerState(settings), longer).plannedSeconds).toBe(2700);
    expect(applySettings(started(), longer).plannedSeconds).toBe(1500);
  });
});

describe('5.7 the timer survives a reload and a closed tab', () => {
  test('FOC-F-001 5.7 a saved running timer resumes with the right time left', () => {
    const saved: unknown = JSON.parse(JSON.stringify(started()));
    const restored = restoreTimerState(saved, settings);
    expect(timerStatus(restored)).toBe('running');
    expect(clockText(remainingMs(restored, at(10).now))).toBe('15:00');
  });

  test('FOC-F-001 5.7 a timer that ran out while closed completes on load', () => {
    const saved: unknown = JSON.parse(JSON.stringify(started()));
    const { state, records } = settleTimer(restoreTimerState(saved, settings), at(40));
    expect(records).toEqual([expect.objectContaining({ completed: true, actualSeconds: 1500 })]);
    expect(state.kind).toBe('short_break');
  });

  test('FOC-F-001 an unreadable saved state starts a fresh timer', () => {
    expect(restoreTimerState(null, settings)).toEqual(initialTimerState(settings));
    expect(restoreTimerState({ kind: 'nap' }, settings)).toEqual(initialTimerState(settings));
  });

  test('FOC-F-001 a running state without a session start is repaired', () => {
    const broken = { ...started(), sessionStartedAt: null };
    expect(restoreTimerState(broken, settings).sessionStartedAt).toBe(TEST_NOW);
  });
});
