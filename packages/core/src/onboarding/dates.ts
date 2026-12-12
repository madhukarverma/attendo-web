// Dates in the pure rules are ISO `YYYY-MM-DD` strings in the institution's time zone, so they
// compare correctly as strings. The app turns its Clock into one of these.

const ISO_DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Throws a RangeError unless `value` looks like `YYYY-MM-DD`. */
export function assertIsoDate(value: string): void {
  if (!ISO_DATE.test(value)) {
    throw new RangeError(`Expected an ISO date (YYYY-MM-DD), got "${value}"`);
  }
}
