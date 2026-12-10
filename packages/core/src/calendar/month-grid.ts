// The month calendar's grid (CAL-F-001): weeks start on Monday (spec 0.6).
import { type IsoDate, addDays, isoWeekday } from '../dates/iso-date';

export interface MonthCell {
  date: IsoDate;
  /** False for the leading and trailing days of the neighbouring months. */
  inMonth: boolean;
}

/** The weeks of a month (4 to 6 rows of 7 days), Monday first. `month` is 1 to 12. */
export function monthGrid(year: number, month: number): MonthCell[][] {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Month out of range: ${String(month)}`);
  }
  const prefix = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
  const first = `${prefix}-01`;
  let date = addDays(first, 1 - isoWeekday(first));
  const weeks: MonthCell[][] = [];
  do {
    const week: MonthCell[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({ date, inMonth: date.startsWith(prefix) });
      date = addDays(date, 1);
    }
    weeks.push(week);
  } while (date.startsWith(prefix));
  return weeks;
}
