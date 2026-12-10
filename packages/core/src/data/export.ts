// DATA-F-001: what goes into the export zip. The data feature (Stage 8 TG9) pulls fresh rows,
// passes them here, turns each table into CSV text with papaparse and zips the files with fflate.

import { EXPORT_FORMAT, EXPORT_TABLES, PERSONAL_TABLES, type PersonalTable } from './catalogue';
import { encodeCell } from './cells';
import { localDate } from './time';

export type ExportRow = Readonly<Record<string, unknown>>;

/**
 * A table as CSV cells: the header, then one guarded row per live row, ordered by ID (UUID v7 IDs
 * sort by creation time). Soft-deleted rows are left out.
 */
export function exportTable(table: PersonalTable, rows: readonly ExportRow[]): string[][] {
  const columns = EXPORT_TABLES[table];
  const live = rows
    .filter((row) => row.deleted_at === null || row.deleted_at === undefined)
    .toSorted((a, b) => compareText(String(a.id), String(b.id)));
  return [
    columns.map((column) => column.name),
    ...live.map((row) => columns.map((column) => encodeCell(column.kind, row[column.name]))),
  ];
}

/** The fields of the person's own profile written to profile.json (6.1, plus the sign-in email). */
export const EXPORT_PROFILE_FIELDS = [
  'id',
  'email',
  'display_name',
  'avatar_url',
  'friend_code',
  'institution_id',
  'programme_id',
  'current_term_id',
  'share_attendance_with_friends',
  'share_grades_with_friends',
  'share_with_teachers',
  'onboarded_at',
  'age_confirmed_at',
  'terms_version',
  'is_teacher_verified',
  'deletion_requested_at',
  'suspended_until',
  'created_at',
] as const;

export interface ExportManifest {
  format: typeof EXPORT_FORMAT.name;
  version: typeof EXPORT_FORMAT.version;
  exported_at: string;
  app_version: string;
  /** Rows written per table. */
  tables: Record<PersonalTable, number>;
  profile: Record<(typeof EXPORT_PROFILE_FIELDS)[number], unknown>;
}

/** The content of profile.json. Profile fields that aren't listed are dropped. */
export function buildExportManifest(input: {
  exportedAt: Date;
  appVersion: string;
  profile: Readonly<Record<string, unknown>>;
  rowCounts: Readonly<Partial<Record<PersonalTable, number>>>;
}): ExportManifest {
  const tables = Object.fromEntries(
    PERSONAL_TABLES.map((table) => [table, input.rowCounts[table] ?? 0]),
  ) as Record<PersonalTable, number>;
  const profile = Object.fromEntries(
    EXPORT_PROFILE_FIELDS.map((field) => [field, input.profile[field] ?? null]),
  ) as ExportManifest['profile'];
  return {
    format: EXPORT_FORMAT.name,
    version: EXPORT_FORMAT.version,
    exported_at: input.exportedAt.toISOString(),
    app_version: input.appVersion,
    tables,
    profile,
  };
}

/** attendo-export-2026-09-15.zip, dated in the institution's time zone. */
export function exportZipName(now: Date, timeZone: string): string {
  return `attendo-export-${localDate(now, timeZone)}.zip`;
}

function compareText(a: string, b: string): number {
  if (a === b) {
    return 0;
  }
  return a < b ? -1 : 1;
}
