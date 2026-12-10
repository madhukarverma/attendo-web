// Quiet hours (NTF-F-005, 6.6). Every kind except reminders is held until the quiet period ends
// (plan D2), then delivered only if it's still relevant (the caller checks relevance).
import type { NotificationKind, NotificationPrefs, QuietHours } from './prefs';
import { addDays, fromLocal, minutesOfDay, toLocal } from './time';

export interface QuietPeriod {
  start: Date;
  /** Exclusive: at exactly `end` the period is over. */
  end: Date;
}

// Most users share their quiet hours and time zone, so the periods around a day are computed
// once and reused (PERF-N-012). Cleared when large.
const periodCache = new Map<string, readonly QuietPeriod[]>();
const PERIOD_CACHE_LIMIT = 5_000;

/** The quiet periods that end on the day before, the day of, and the day after `instant`. */
function periodsAround(instant: Date, quiet: QuietHours, timeZone: string): readonly QuietPeriod[] {
  if (!quiet.enabled || quiet.from === quiet.to) return [];
  const today = toLocal(instant, timeZone).date;
  const key = `${timeZone}|${quiet.from}|${quiet.to}|${today}`;
  let periods = periodCache.get(key);
  if (periods === undefined) {
    if (periodCache.size >= PERIOD_CACHE_LIMIT) periodCache.clear();
    periods = computePeriods(today, quiet, timeZone);
    periodCache.set(key, periods);
  }
  return periods;
}

function computePeriods(
  today: string,
  quiet: QuietHours,
  timeZone: string,
): readonly QuietPeriod[] {
  const overnight = minutesOfDay(quiet.from) > minutesOfDay(quiet.to);
  return [-1, 0, 1].map((offset) => {
    const endDate = addDays(today, offset);
    const startDate = overnight ? addDays(endDate, -1) : endDate;
    return {
      start: fromLocal(startDate, quiet.from, timeZone),
      end: fromLocal(endDate, quiet.to, timeZone),
    };
  });
}

/** The quiet period that contains `instant`, if any. `from` is inside it and `to` isn't. */
export function quietPeriodAt(
  instant: Date,
  quiet: QuietHours,
  timeZone: string,
): QuietPeriod | null {
  const ms = instant.getTime();
  const period = periodsAround(instant, quiet, timeZone).find(
    (candidate) => candidate.start.getTime() <= ms && ms < candidate.end.getTime(),
  );
  return period === undefined ? null : copy(period);
}

/** Cached periods are shared, so callers get their own Date objects. */
function copy(period: QuietPeriod): QuietPeriod {
  return { start: new Date(period.start.getTime()), end: new Date(period.end.getTime()) };
}

/** A quiet period whose end falls in [from, to], if any (the end of a hold in a tick window). */
export function quietPeriodEndingBetween(
  from: Date,
  to: Date,
  quiet: QuietHours,
  timeZone: string,
): QuietPeriod | null {
  const period = periodsAround(to, quiet, timeZone).find(
    (candidate) =>
      candidate.end.getTime() >= from.getTime() && candidate.end.getTime() <= to.getTime(),
  );
  return period === undefined ? null : copy(period);
}

/** Reminders the user set themselves are never held (6.6). */
export function isHeldByQuietHours(kind: NotificationKind): boolean {
  return kind !== 'reminder';
}

/** When a notification due at `dueAt` is delivered: at once, or at the end of quiet hours. */
export function deliveryTime(
  kind: NotificationKind,
  dueAt: Date,
  prefs: NotificationPrefs,
  timeZone: string,
): Date {
  if (!isHeldByQuietHours(kind)) return dueAt;
  return quietPeriodAt(dueAt, prefs.quiet_hours, timeZone)?.end ?? dueAt;
}
