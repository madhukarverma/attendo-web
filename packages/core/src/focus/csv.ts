// FOC-F-002 "Export CSV" of focus sessions, with the SEC-S-016 formula-injection guard that the
// Stage 8 data export (DATA-F-001) reuses.
import type { FocusSessionRecord } from './timer';

const RISKY_START = /^[=+\-@\t\r]/;

/** SEC-S-016: a cell starting with =, +, -, @, tab or CR gets a leading apostrophe. */
export function safeCsvCell(value: string): string {
  return RISKY_START.test(value) ? `'${value}` : value;
}

function quoted(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

/** RFC 4180 text with CRLF line ends. Every cell passes through `safeCsvCell`. */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return rows
    .map((row) => row.map((cell) => quoted(safeCsvCell(cell))).join(',') + '\r\n')
    .join('');
}

export const FOCUS_CSV_COLUMNS = [
  'date',
  'started_at',
  'kind',
  'subject',
  'planned_seconds',
  'actual_seconds',
  'completed',
] as const;

/** FOC-F-002: one row per session, in the order given. `subjectName(null)` is "General". */
export function focusSessionsCsv(
  sessions: readonly FocusSessionRecord[],
  subjectName: (subjectId: string | null) => string,
): string {
  return toCsv([
    [...FOCUS_CSV_COLUMNS],
    ...sessions.map((session) => [
      session.date,
      session.startedAt,
      session.kind,
      subjectName(session.subjectId),
      String(session.plannedSeconds),
      String(session.actualSeconds),
      String(session.completed),
    ]),
  ]);
}
