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
