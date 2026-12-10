// ISO calendar dates (yyyy-mm-dd) as whole day numbers. Dates are already in the institution's
// time zone (6.4 stores marks as `date`), so no time zone is involved here.

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

/** Days since 1970-01-01. Throws RangeError for anything that isn't a real yyyy-mm-dd date. */
export function dayNumber(isoDate: string): number {
  const match = ISO_DATE.exec(isoDate);
  const [, year = '', month = '', day = ''] = match ?? [];
  const ms = Date.UTC(Number(year), Number(month) - 1, Number(day));
  const check = new Date(ms);
  if (
    match === null ||
    check.getUTCFullYear() !== Number(year) ||
    check.getUTCMonth() !== Number(month) - 1 ||
    check.getUTCDate() !== Number(day)
  ) {
    throw new RangeError(`Not an ISO date: ${isoDate}`);
  }
  return ms / MS_PER_DAY;
}

/** The yyyy-mm-dd date of a day number. */
export function isoDate(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

/** ISO weekday: Monday = 1 to Sunday = 7 (spec 5.4). 1970-01-01 was a Thursday. */
export function isoWeekday(day: number): number {
  return ((((day + 3) % 7) + 7) % 7) + 1;
}

/** The Monday that starts the ISO week containing the day (spec 0.6: weeks start on Monday). */
export function startOfIsoWeek(day: number): number {
  return day - (isoWeekday(day) - 1);
}
