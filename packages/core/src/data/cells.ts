// Writing values into CSV cells and reading them back (DATA-F-001, DATA-F-002). Every cell goes
// through the formula guard (SEC-S-016) on the way out and loses it on the way in.

import type { ColumnKind } from './catalogue';
import { guardCsvCell, unguardCsvCell } from './csv-guard';

export type DecodedCell = { ok: true; value: unknown } | { ok: false };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INTEGER = /^-?\d+$/;
const DECIMAL = /^-?\d+(\.\d+)?$/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$/i;

/** The cell text for a value, guarded. Null and undefined become an empty cell. */
export function encodeCell(kind: ColumnKind, value: unknown): string {
  return guardCsvCell(plainText(kind, value));
}

function plainText(kind: ColumnKind, value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (kind === 'json' || kind === 'integer_list') {
    return JSON.stringify(value);
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value);
}

/** Reads a cell. An empty cell is null for every kind; the row validator decides if that's allowed. */
export function decodeCell(kind: ColumnKind, cell: string): DecodedCell {
  const text = unguardCsvCell(cell);
  if (text === '') {
    return { ok: true, value: null };
  }
  switch (kind) {
    case 'text':
      return { ok: true, value: text };
    case 'uuid':
      return UUID.test(text) ? { ok: true, value: text.toLowerCase() } : { ok: false };
    case 'integer': {
      const n = Number(text);
      return INTEGER.test(text) && Number.isSafeInteger(n) ? { ok: true, value: n } : { ok: false };
    }
    case 'decimal':
      return DECIMAL.test(text) ? { ok: true, value: Number(text) } : { ok: false };
    case 'boolean':
      return text === 'true' || text === 'false'
        ? { ok: true, value: text === 'true' }
        : { ok: false };
    case 'date':
      return isCalendarDate(text) ? { ok: true, value: text } : { ok: false };
    case 'time':
      return decodeTime(text);
    case 'timestamp':
      return decodeTimestamp(text);
    case 'json':
      return decodeJson(text);
    case 'integer_list':
      return decodeIntegerList(text);
  }
}

/**
 * One text form per value, so a row read from the device and the same row read from a file
 * compare equal ("3.50" and 3.5, "09:00" and "09:00:00", any time zone offset).
 */
export function canonicalCell(kind: ColumnKind, value: unknown): string {
  const text = plainText(kind, value);
  const decoded = decodeCell(kind, text);
  return decoded.ok ? plainText(kind, decoded.value) : text;
}

function isCalendarDate(text: string): boolean {
  const match = DATE.exec(text);
  if (match === null) {
    return false;
  }
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function decodeTime(text: string): DecodedCell {
  if (!TIME.test(text)) {
    return { ok: false };
  }
  // HH:mm gains ":00"; fractions of a second are dropped.
  return { ok: true, value: text.length === 5 ? `${text}:00` : text.slice(0, 8) };
}

function decodeTimestamp(text: string): DecodedCell {
  // Postgres writes a whole-hour offset as "+00", which Date.parse doesn't read.
  const ms = Date.parse(text.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'));
  return TIMESTAMP.test(text) && Number.isFinite(ms)
    ? { ok: true, value: new Date(ms).toISOString() }
    : { ok: false };
}

function decodeJson(text: string): DecodedCell {
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false };
  }
}

function decodeIntegerList(text: string): DecodedCell {
  const parsed = decodeJson(text);
  if (
    parsed.ok &&
    Array.isArray(parsed.value) &&
    parsed.value.every((item) => Number.isSafeInteger(item))
  ) {
    return parsed;
  }
  return { ok: false };
}
