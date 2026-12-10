// Spec 5.10 weekly trend: for a subject, the cumulative percent at the end of each ISO week from
// the term start to today (plan D4: weeks with nothing held yet are gaps; D5: the current week
// runs to today).
import { dayNumber, isoDate, startOfIsoWeek } from './dates';

export interface TrendMark {
  /** yyyy-mm-dd */
  readonly date: string;
  readonly status: 'present' | 'absent' | 'cancelled';
  /** 1, or 2 for a double class. */
  readonly sessions: number;
}

export interface TrendPoint {
  /** The Monday of the ISO week. */
  readonly weekStart: string;
  /** The last day counted: the week's Sunday, or today for the current week. */
  readonly through: string;
  /** Cumulative from the term start. */
  readonly present: number;
  readonly held: number;
  /** Cumulative percent, or null while nothing has been held (a gap, not 0%). */
  readonly percent: number | null;
  /** True for the week containing today ("This week" in the table view). */
  readonly current: boolean;
}

/**
 * One point per ISO week from the week of termStart to the week of today. Marks outside
 * termStart..today are ignored (ATT-F-012 allows none). Empty when today is before termStart.
 */
export function weeklyTrend(
  marks: readonly TrendMark[],
  termStart: string,
  today: string,
): TrendPoint[] {
  const first = dayNumber(termStart);
  const last = dayNumber(today);
  if (last < first) {
    return [];
  }

  const byWeek = new Map<number, { present: number; held: number }>();
  for (const mark of marks) {
    const day = dayNumber(mark.date);
    if (day < first || day > last || mark.status === 'cancelled') {
      continue;
    }
    const week = startOfIsoWeek(day);
    const totals = byWeek.get(week) ?? { present: 0, held: 0 };
    totals.held += mark.sessions;
    if (mark.status === 'present') {
      totals.present += mark.sessions;
    }
    byWeek.set(week, totals);
  }

  const points: TrendPoint[] = [];
  const currentWeek = startOfIsoWeek(last);
  let present = 0;
  let held = 0;
  for (let week = startOfIsoWeek(first); week <= currentWeek; week += 7) {
    const totals = byWeek.get(week);
    present += totals?.present ?? 0;
    held += totals?.held ?? 0;
    points.push({
      weekStart: isoDate(week),
      through: isoDate(Math.min(week + 6, last)),
      present,
      held,
      percent: held === 0 ? null : (present * 100) / held,
      current: week === currentWeek,
    });
  }
  return points;
}
