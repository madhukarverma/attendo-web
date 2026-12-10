// Spec 5.7 summary, for the Stats tab (FOC-F-002) and the Home focus card (HOME-F-002).
import { addDays, type LocalDate } from '../tasks/local-date';
import type { FocusSessionRecord } from './timer';

export type FocusSessionLike = Pick<
  FocusSessionRecord,
  'date' | 'startedAt' | 'kind' | 'subjectId' | 'actualSeconds' | 'completed'
>;

export interface FocusSummary {
  todayMinutes: number;
  /** The last 7 days, today included. */
  weekMinutes: number;
  totalMinutes: number;
  completedFocusSessions: number;
  streakDays: number;
  /** Oldest first. */
  last7Days: { date: LocalDate; minutes: number }[];
  /** Largest first, zeros dropped. A null subject is "General". */
  bySubject: { subjectId: string | null; minutes: number }[];
}

/** 5.7: minutes are the integer division of the seconds by 60. */
function minutes(seconds: number): number {
  return Math.floor(seconds / 60);
}

/**
 * 5.7 summary over focus sessions; breaks don't count. Minutes include stopped focus sessions
 * that were saved (at least a minute), because that time was spent focusing.
 */
export function focusSummary(
  sessions: readonly FocusSessionLike[],
  today: LocalDate,
): FocusSummary {
  const focus = sessions.filter((session) => session.kind === 'focus');
  const secondsOf = (rows: readonly FocusSessionLike[]) =>
    rows.reduce((sum, row) => sum + Math.max(0, row.actualSeconds), 0);

  const weekStart = addDays(today, -6);
  const last7 = [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(weekStart, offset));
  const onDay = (date: LocalDate) => focus.filter((session) => session.date === date);

  const bySubject = new Map<string | null, number>();
  for (const session of focus) {
    const seconds = bySubject.get(session.subjectId) ?? 0;
    bySubject.set(session.subjectId, seconds + Math.max(0, session.actualSeconds));
  }

  return {
    todayMinutes: minutes(secondsOf(onDay(today))),
    weekMinutes: minutes(
      secondsOf(focus.filter((session) => session.date >= weekStart && session.date <= today)),
    ),
    totalMinutes: minutes(secondsOf(focus)),
    completedFocusSessions: focus.filter((session) => session.completed).length,
    streakDays: focusStreak(focus, today),
    last7Days: last7.map((date) => ({ date, minutes: minutes(secondsOf(onDay(date))) })),
    bySubject: [...bySubject]
      .map(([subjectId, seconds]) => ({ subjectId, minutes: minutes(seconds) }))
      .filter((row) => row.minutes > 0)
      .sort(
        (a, b) => b.minutes - a.minutes || (a.subjectId ?? '').localeCompare(b.subjectId ?? ''),
      ),
  };
}

/**
 * 5.7 streak: consecutive days with at least one completed focus session, ending today, or
 * yesterday if there's none yet today.
 */
function focusStreak(focus: readonly FocusSessionLike[], today: LocalDate): number {
  const days = new Set(focus.filter((session) => session.completed).map((session) => session.date));
  let date = days.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (days.has(date)) {
    streak += 1;
    date = addDays(date, -1);
  }
  return streak;
}

export const RECENT_SESSIONS_PAGE = 50;

/** FOC-F-002 recent sessions, newest first, 50 per page (spec 0.6). */
export function recentSessions<T extends FocusSessionLike>(sessions: readonly T[], page = 0): T[] {
  return [...sessions]
    .sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))
    .slice(page * RECENT_SESSIONS_PAGE, (page + 1) * RECENT_SESSIONS_PAGE);
}
