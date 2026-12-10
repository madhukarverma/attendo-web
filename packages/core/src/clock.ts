// Spec 14.3: time-dependent code reads the time from a Clock, so tests can fix it.

/** The source of the current time. Inject it; never call `Date.now()` in domain code. */
export interface Clock {
  /** The current instant, as a new `Date` on every call (callers may mutate it safely). */
  now(): Date;
}

/** The fixed instant every time-dependent test uses (spec 14.3): 15 Sep 2026, 09:00 IST. */
export const TEST_NOW = '2026-09-15T09:00:00+05:30';

/** The real clock, for app code. */
export const systemClock: Clock = {
  now: () => new Date(),
};

// An ISO 8601 date-time must end in Z or an offset: without one it's read in the machine's own
// time zone, and a test would pass in IST but fail in CI (UTC).
const EXPLICIT_OFFSET = /T.*(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * A clock stopped at one instant, for tests. Defaults to {@link TEST_NOW}.
 * Accepts an ISO 8601 date-time with `Z` or an offset, epoch milliseconds or a `Date`.
 * @throws {RangeError} when the instant is invalid, or a string has no `Z` or offset.
 */
export function fixedClock(at: string | number | Date = TEST_NOW): Clock {
  const epochMs = new Date(at).getTime();
  if (Number.isNaN(epochMs) || (typeof at === 'string' && !EXPLICIT_OFFSET.test(at))) {
    throw new RangeError(`fixedClock: not an unambiguous instant: ${String(at)}`);
  }
  return { now: () => new Date(epochMs) };
}
