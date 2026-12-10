// Spec 5.7 focus timer (FOC-F-001). The state is plain JSON, persisted on the device (Dexie), so
// a reload or a closed tab resumes it. Remaining time always comes from wall-clock time, never
// from counting ticks: callers pass `now` (Clock.now() in epoch milliseconds) to every function.
import { z } from 'zod';
import { localDateAt, type LocalDate } from '../tasks/local-date';
import { plannedSecondsFor, type FocusKind, type FocusSettings } from './settings';

export interface TimerState {
  kind: FocusKind;
  plannedSeconds: number;
  /** When the current run started or resumed (epoch ms); null while idle or paused. */
  startedAt: number | null;
  /** Milliseconds left at the last pause; null before the first pause. */
  pausedRemaining: number | null;
  /** Focus sessions completed in this cycle; back to 0 after a long break. */
  completedFocusCount: number;
  /** When this session first started (epoch ms); null while idle. */
  sessionStartedAt: number | null;
  /** The subject chosen for this session; null is "General". */
  subjectId: string | null;
}

export type TimerStatus = 'idle' | 'running' | 'paused';

/** 5.7 session record, the shape of a `focus_sessions` row. */
export interface FocusSessionRecord {
  /** The local date the session started, in the institution's time zone. */
  date: LocalDate;
  /** ISO timestamp. */
  startedAt: string;
  kind: FocusKind;
  subjectId: string | null;
  plannedSeconds: number;
  actualSeconds: number;
  /** True only when the timer reached zero. */
  completed: boolean;
}

export interface TimerContext {
  now: number;
  /** The institution's IANA time zone (spec 0.6), for the record's date. */
  timeZone: string;
  settings: FocusSettings;
}

export interface TimerUpdate {
  state: TimerState;
  /** Records to save, oldest first. */
  records: FocusSessionRecord[];
}

/** 5.7: reset or skip saves a stopped session only once at least this much has run. */
export const MIN_RECORDED_SECONDS = 60;

export function initialTimerState(settings: FocusSettings): TimerState {
  return idleState('focus', 0, null, settings);
}

function idleState(
  kind: FocusKind,
  completedFocusCount: number,
  subjectId: string | null,
  settings: FocusSettings,
): TimerState {
  return {
    kind,
    plannedSeconds: plannedSecondsFor(kind, settings),
    startedAt: null,
    pausedRemaining: null,
    completedFocusCount,
    sessionStartedAt: null,
    subjectId,
  };
}

export function timerStatus(state: TimerState): TimerStatus {
  if (state.startedAt !== null) return 'running';
  return state.sessionStartedAt === null ? 'idle' : 'paused';
}

function budgetMs(state: TimerState): number {
  return state.pausedRemaining ?? state.plannedSeconds * 1000;
}

/** Milliseconds left at `now`, never below zero. */
export function remainingMs(state: TimerState, now: number): number {
  if (state.startedAt === null) return budgetMs(state);
  return Math.max(0, budgetMs(state) - Math.max(0, now - state.startedAt));
}

/** How far the dial's arc has filled, from 0 to 1. */
export function timerProgress(state: TimerState, now: number): number {
  const planned = state.plannedSeconds * 1000;
  return planned === 0 ? 1 : 1 - remainingMs(state, now) / planned;
}

/** 5.7 clock text: mm:ss, rounded up to the whole second (25:00 at the start, never 24:59). */
export function clockText(remaining: number): string {
  const seconds = Math.max(0, Math.ceil(remaining / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

function record(
  state: TimerState,
  sessionStartedAt: number,
  actualSeconds: number,
  completed: boolean,
  timeZone: string,
): FocusSessionRecord {
  return {
    date: localDateAt(sessionStartedAt, timeZone),
    startedAt: new Date(sessionStartedAt).toISOString(),
    kind: state.kind,
    subjectId: state.subjectId,
    plannedSeconds: state.plannedSeconds,
    actualSeconds,
    completed,
  };
}

/** What follows the current session, and the cycle count after it. */
function following(
  state: TimerState,
  completed: boolean,
  settings: FocusSettings,
): { kind: FocusKind; completedFocusCount: number } {
  if (state.kind === 'focus') {
    const count = state.completedFocusCount + (completed ? 1 : 0);
    return {
      kind: count >= settings.long_every ? 'long_break' : 'short_break',
      completedFocusCount: count,
    };
  }
  return {
    kind: 'focus',
    completedFocusCount: state.kind === 'long_break' ? 0 : state.completedFocusCount,
  };
}

/** Moves to the next kind. A break starts at `startAt` when `auto_start_breaks` is on. */
function advance(
  state: TimerState,
  completed: boolean,
  startAt: number,
  settings: FocusSettings,
): TimerState {
  const next = following(state, completed, settings);
  const idle = idleState(next.kind, next.completedFocusCount, state.subjectId, settings);
  if (next.kind === 'focus' || !settings.auto_start_breaks) return idle;
  return { ...idle, startedAt: startAt, sessionStartedAt: startAt };
}

/**
 * Completes every session that reached zero by `now`, including ones that ended while the tab
 * was closed. Call it on load, on every tick and before any action.
 */
export function settleTimer(state: TimerState, context: TimerContext): TimerUpdate {
  const records: FocusSessionRecord[] = [];
  let current = state;
  while (current.startedAt !== null && remainingMs(current, context.now) === 0) {
    const endedAt = current.startedAt + budgetMs(current);
    records.push(
      record(
        current,
        current.sessionStartedAt ?? current.startedAt,
        current.plannedSeconds,
        true,
        context.timeZone,
      ),
    );
    current = advance(current, true, endedAt, context.settings);
  }
  return { state: current, records };
}

/** Start, or resume after a pause. */
export function startTimer(state: TimerState, context: TimerContext): TimerUpdate {
  const settled = settleTimer(state, context);
  const current = settled.state;
  if (current.startedAt !== null) return settled;
  return {
    state: {
      ...current,
      startedAt: context.now,
      sessionStartedAt: current.sessionStartedAt ?? context.now,
    },
    records: settled.records,
  };
}

export function pauseTimer(state: TimerState, context: TimerContext): TimerUpdate {
  const settled = settleTimer(state, context);
  const current = settled.state;
  if (current.startedAt === null) return settled;
  return {
    state: { ...current, startedAt: null, pausedRemaining: remainingMs(current, context.now) },
    records: settled.records,
  };
}

/** A stopped session's record, when at least a minute has run. */
function stoppedRecord(state: TimerState, context: TimerContext): FocusSessionRecord[] {
  if (state.sessionStartedAt === null) return [];
  const actual = Math.floor((state.plannedSeconds * 1000 - remainingMs(state, context.now)) / 1000);
  if (actual < MIN_RECORDED_SECONDS) return [];
  return [record(state, state.sessionStartedAt, actual, false, context.timeZone)];
}

/** FOC-F-001 Reset: back to the start of the same kind, saving the session if a minute ran. */
export function resetTimer(state: TimerState, context: TimerContext): TimerUpdate {
  const settled = settleTimer(state, context);
  const current = settled.state;
  return {
    state: idleState(
      current.kind,
      current.completedFocusCount,
      current.subjectId,
      context.settings,
    ),
    records: [...settled.records, ...stoppedRecord(current, context)],
  };
}

/** FOC-F-001 Skip: moves to the next kind, saving the session if a minute ran. */
export function skipTimer(state: TimerState, context: TimerContext): TimerUpdate {
  const settled = settleTimer(state, context);
  const current = settled.state;
  return {
    state: advance(current, false, context.now, context.settings),
    records: [...settled.records, ...stoppedRecord(current, context)],
  };
}

/** The subject chooser ("General" is null). */
export function chooseSubject(state: TimerState, subjectId: string | null): TimerState {
  return { ...state, subjectId };
}

/** New settings change the length of an idle session only; a started one keeps its length. */
export function applySettings(state: TimerState, settings: FocusSettings): TimerState {
  if (timerStatus(state) !== 'idle') return state;
  return { ...state, plannedSeconds: plannedSecondsFor(state.kind, settings) };
}

/** FOC-F-001 sequence indicator, "1 of 4 before a long break". */
export function cyclePosition(
  state: TimerState,
  settings: FocusSettings,
): { position: number; of: number } {
  const position = state.completedFocusCount + (state.kind === 'focus' ? 1 : 0);
  return { position: Math.min(position, settings.long_every), of: settings.long_every };
}

/** FOC-F-001 "Up next" card: the kind after this session ends, and its length in minutes. */
export function upNext(
  state: TimerState,
  settings: FocusSettings,
): { kind: FocusKind; minutes: number } {
  const { kind } = following(state, true, settings);
  return { kind, minutes: plannedSecondsFor(kind, settings) / 60 };
}

const storedStateSchema = z.object({
  kind: z.enum(['focus', 'short_break', 'long_break']),
  plannedSeconds: z
    .int()
    .min(60)
    .max(90 * 60),
  startedAt: z.number().nullable(),
  pausedRemaining: z.number().min(0).nullable(),
  completedFocusCount: z.int().min(0).max(8),
  sessionStartedAt: z.number().nullable(),
  subjectId: z.string().nullable(),
});

/**
 * Restores the state saved on the device. Anything unreadable starts a fresh timer rather than
 * failing. Call `settleTimer` afterwards to complete sessions that ended while the tab was closed.
 */
export function restoreTimerState(value: unknown, settings: FocusSettings): TimerState {
  const parsed = storedStateSchema.safeParse(value);
  if (!parsed.success) return initialTimerState(settings);
  const state = parsed.data;
  if (state.startedAt !== null && state.sessionStartedAt === null) {
    return { ...state, sessionStartedAt: state.startedAt };
  }
  return state;
}
