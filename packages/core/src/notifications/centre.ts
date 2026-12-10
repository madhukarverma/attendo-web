// The notification centre (NTF-F-006): the last 60 days, grouped by local day, newest first,
// with unread counts for the dots and "Mark all as read".
import { addDays, toLocal, type LocalDate } from './time';

/** PRV-P-007 keeps notifications for 60 days; the centre shows the same span. */
export const CENTRE_DAYS = 60;

export interface CentreItem {
  id: string;
  fireAt: Date;
  readAt: Date | null;
}

export interface CentreDay<T extends CentreItem> {
  date: LocalDate;
  relative: 'today' | 'yesterday' | null;
  /** Newest first. */
  items: T[];
  unread: number;
}

export function groupForCentre<T extends CentreItem>(
  items: readonly T[],
  now: Date,
  timeZone: string,
): { days: CentreDay<T>[]; unread: number } {
  const cutoff = now.getTime() - CENTRE_DAYS * 86_400_000;
  const today = toLocal(now, timeZone).date;
  const yesterday = addDays(today, -1);
  const byDate = new Map<LocalDate, T[]>();
  for (const item of items) {
    if (item.fireAt.getTime() < cutoff) continue;
    const date = toLocal(item.fireAt, timeZone).date;
    const list = byDate.get(date);
    if (list === undefined) byDate.set(date, [item]);
    else list.push(item);
  }
  const days = [...byDate.entries()]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([date, list]): CentreDay<T> => ({
      date,
      relative: date === today ? 'today' : date === yesterday ? 'yesterday' : null,
      items: list.sort((a, b) => b.fireAt.getTime() - a.fireAt.getTime()),
      unread: list.filter((item) => item.readAt === null).length,
    }));
  return { days, unread: days.reduce((sum, day) => sum + day.unread, 0) };
}

/** The ids "Mark all as read" updates. */
export function unreadIds(items: readonly CentreItem[]): string[] {
  return items.filter((item) => item.readAt === null).map((item) => item.id);
}
