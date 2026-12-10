// Wall-clock times as 'HH:mm' (Postgres `time` values may carry seconds: 'HH:mm:ss').

/** A wall-clock time, 'HH:mm' or 'HH:mm:ss'. */
export type LocalTime = string;

const LOCAL_TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export function isLocalTime(value: string): boolean {
  return LOCAL_TIME.test(value);
}

/** Minutes since midnight. Seconds are dropped. Throws on an invalid time. */
export function toMinutes(time: LocalTime): number {
  const match = LOCAL_TIME.exec(time);
  if (!match) throw new RangeError(`Not a local time: ${time}`);
  return Number(match[1]) * 60 + Number(match[2]);
}

/** 'HH:mm' for minutes since midnight (0 to 1439). */
export function fromMinutes(minutes: number): LocalTime {
  if (!Number.isInteger(minutes) || minutes < 0 || minutes >= 24 * 60) {
    throw new RangeError(`Minutes out of range: ${String(minutes)}`);
  }
  const hh = Math.floor(minutes / 60);
  const mm = minutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

/** Negative, zero or positive, like a sort comparator. */
export function compareTimes(a: LocalTime, b: LocalTime): number {
  return toMinutes(a) - toMinutes(b);
}
