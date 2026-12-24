// The synced tables this version of the app knows (spec 4.4.1), each with the schema a local
// write must pass (4.4.4, SEC-S-007). Later stages add their tables here, to the Dexie schema in
// db.ts (a new version) and to sync_push and sync_pull in a migration.
import {
  attendanceMarkRowSchema,
  subjectRowSchema,
  userPreferencesRowSchema,
  type AttendanceMarkRow,
  type SubjectRow,
  type UserPreferencesRow,
} from '@attendo/db';

export interface SyncRows {
  subjects: SubjectRow;
  attendance_marks: AttendanceMarkRow;
  user_preferences: UserPreferencesRow;
}

export type SyncTable = keyof SyncRows;
export type SyncRow = SyncRows[SyncTable];

export const SYNC_TABLES: readonly SyncTable[] = [
  'subjects',
  'attendance_marks',
  'user_preferences',
];

export const ROW_SCHEMAS = {
  subjects: subjectRowSchema,
  attendance_marks: attendanceMarkRowSchema,
  user_preferences: userPreferencesRowSchema,
} as const;

export function isSyncTable(value: string): value is SyncTable {
  return (SYNC_TABLES as readonly string[]).includes(value);
}

const COLUMNS = Object.fromEntries(
  Object.entries(ROW_SCHEMAS).map(([table, schema]) => [table, new Set(Object.keys(schema.shape))]),
) as unknown as Record<SyncTable, ReadonlySet<string>>;

/**
 * Whether this version knows the column. One it doesn't know is a newer release's (15.4's expand
 * step): it can come in a pull, or still be on the device after a rollback to this version. It is
 * left out of what this version stores and sends, so the strict schemas pass; the server keeps its
 * value, because keys a pushed row leaves out keep their stored value.
 */
export function isColumn(table: SyncTable, name: string): boolean {
  return COLUMNS[table].has(name);
}
