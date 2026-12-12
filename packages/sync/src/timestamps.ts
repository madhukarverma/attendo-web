// `client_updated_at` compared the way Postgres compares it, to the microsecond. The server writes
// up to 6 fractional digits and an offset (to_jsonb); the device writes 3 and `Z` (toISOString).
// Date.parse only promises 3 digits, so the fraction is read here and the rest is handed to
// Date.parse in a form the ES date format covers.
const TIMESTAMP = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}:\d{2})$/;

/** Microseconds since the epoch, or null when the value isn't an ISO timestamp with an offset. */
export function timestampMicros(value: string): number | null {
  const match = TIMESTAMP.exec(value);
  if (!match) return null;
  const [, base = '', fraction = '', zone = ''] = match;
  const milliseconds = Date.parse(`${base}${zone}`);
  if (Number.isNaN(milliseconds)) return null;
  return milliseconds * 1000 + Number(fraction.padEnd(6, '0').slice(0, 6));
}
