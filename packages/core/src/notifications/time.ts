// Local dates and times in an institution's time zone, on the built-in Intl API (plan D4).
// Core may import only zod, date-fns and uuid (spec 4.5), and date-fns has no time zone support.

/** A local calendar date, `yyyy-MM-dd`. */
export type LocalDate = string;
/** A local wall-clock time, `HH:mm` on a 24-hour clock (`HH:mm:ss` from Postgres is accepted). */
export type LocalTime = string;

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

const LOCAL_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCAL_TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/;

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timeZone);
  if (formatter === undefined) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(timeZone, formatter);
  }
  return formatter;
}

/** True when Intl knows the time zone (for example `Asia/Kolkata`). */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    formatterFor(timeZone);
    return true;
  } catch {
    return false;
  }
}

// Offsets change only on whole minutes, so the reading is cached per zone and UTC minute. A tick
// asks about a few dozen distinct minutes for thousands of users (PERF-N-012, the 4 CPU-hour
// Vercel budget in the Stage 5 plan's risks). The cache is cleared when it grows large.
const wallCache = new Map<string, Map<number, number>>();
const WALL_CACHE_LIMIT = 20_000;
let wallCacheSize = 0;

/** The wall-clock reading in `timeZone` at `instant`, to the second, as if it were UTC. */
function wallClockMs(instant: Date, timeZone: string): number {
  const ms = instant.getTime();
  if (Number.isNaN(ms)) throw new RangeError('Invalid time value');
  const minuteStart = Math.floor(ms / MINUTE_MS) * MINUTE_MS;
  let zone = wallCache.get(timeZone);
  if (zone === undefined) {
    zone = new Map();
    wallCache.set(timeZone, zone);
  }
  let wallAtMinute = zone.get(minuteStart);
  if (wallAtMinute === undefined) {
    const parts = formatterFor(timeZone).formatToParts(new Date(minuteStart));
    const part = (type: Intl.DateTimeFormatPartTypes): number =>
      Number(parts.find((p) => p.type === type)?.value);
    wallAtMinute = Date.UTC(
      part('year'),
      part('month') - 1,
      part('day'),
      part('hour'),
      part('minute'),
    );
    if (wallCacheSize >= WALL_CACHE_LIMIT) {
      wallCache.clear();
      wallCacheSize = 0;
      zone = new Map();
      wallCache.set(timeZone, zone);
    }
    zone.set(minuteStart, wallAtMinute);
    wallCacheSize += 1;
  }
  return wallAtMinute + Math.floor((ms - minuteStart) / 1000) * 1000;
}

/** The zone's offset from UTC at `instant`, in milliseconds. */
function offsetMs(instant: Date, timeZone: string): number {
  const ms = instant.getTime();
  return wallClockMs(instant, timeZone) - (ms - (((ms % 1000) + 1000) % 1000));
}

function parseDate(date: LocalDate): [number, number, number] {
  const match = LOCAL_DATE.exec(date);
  if (match === null) throw new RangeError(`Not a local date: ${date}`);
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Minutes since midnight of an `HH:mm` time. Seconds, if given, are ignored. */
export function minutesOfDay(time: LocalTime): number {
  const match = LOCAL_TIME.exec(time);
  if (match === null) throw new RangeError(`Not a local time: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** `HH:mm` for a time that may carry seconds (`14:00:00` becomes `14:00`). */
export function normalizeTime(time: LocalTime): LocalTime {
  const minutes = minutesOfDay(time);
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** The local date and whole minutes since local midnight at `instant`. */
export function toLocal(instant: Date, timeZone: string): { date: LocalDate; minutes: number } {
  const wall = wallClockMs(instant, timeZone);
  const date = new Date(wall).toISOString().slice(0, 10);
  const minutes = Math.floor((((wall % DAY_MS) + DAY_MS) % DAY_MS) / MINUTE_MS);
  return { date, minutes };
}

/**
 * The instant when the wall clock in `timeZone` reads `date` `time`. A time skipped by a
 * daylight-saving jump moves forward by the size of the jump.
 */
export function fromLocal(date: LocalDate, time: LocalTime, timeZone: string): Date {
  const [year, month, day] = parseDate(date);
  const minutes = minutesOfDay(time);
  const wall = Date.UTC(year, month - 1, day) + minutes * MINUTE_MS;
  const firstGuess = wall - offsetMs(new Date(wall), timeZone);
  return new Date(wall - offsetMs(new Date(firstGuess), timeZone));
}

/** `date` moved by `days` calendar days. */
export function addDays(date: LocalDate, days: number): LocalDate {
  const [year, month, day] = parseDate(date);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

/** Whole calendar days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: LocalDate, to: LocalDate): number {
  const [fy, fm, fd] = parseDate(from);
  const [ty, tm, td] = parseDate(to);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}
