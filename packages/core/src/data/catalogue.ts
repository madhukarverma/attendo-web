// DATA-F-001: the export format, version 1. One CSV per personal table (spec 4.4.1 and 6.4), with
// these documented columns in this order. The README in the zip lists them, and the import
// accepts a file only when its header is exactly this set (DATA-F-002, SEC-S-007).
//
// Server-managed columns (`user_id`, `updated_at`, `sync_seq`, `deleted_at`) are left out: the
// import writes rows for whoever is signed in, and soft-deleted rows are not exported. The format
// is a public contract, so a change to it bumps EXPORT_FORMAT.version.

export const EXPORT_FORMAT = { name: 'attendo-export', version: 1 } as const;

/** How a column's values are written in the CSV. */
export type ColumnKind =
  /** Lower-case UUID text. */
  | 'uuid'
  | 'text'
  | 'integer'
  /** Decimal text such as "3.5". */
  | 'decimal'
  /** "true" or "false". */
  | 'boolean'
  /** yyyy-MM-dd. */
  | 'date'
  /** HH:mm:ss, 24-hour. */
  | 'time'
  /** ISO 8601 in UTC, such as 2026-09-15T03:30:00.000Z. */
  | 'timestamp'
  /** JSON text. */
  | 'json'
  /** A JSON array of whole numbers, such as [1,3,5]. */
  | 'integer_list';

export interface ExportColumn {
  name: string;
  kind: ColumnKind;
  /** The personal table this column points at, checked on import. */
  references?: PersonalTable;
}

export const PERSONAL_TABLES = [
  'subjects',
  'attendance_marks',
  'timetable_slots',
  'personal_events',
  'assessments',
  'course_results',
  'focus_sessions',
  'habits',
  'habit_checkins',
  'board_columns',
  'board_cards',
  'reminders',
  'syllabus_progress',
  'user_preferences',
] as const;

export type PersonalTable = (typeof PERSONAL_TABLES)[number];

/**
 * Tables whose row ID is computed from a natural key (spec 4.4.3). The import recomputes the ID
 * for the signed-in person, so a file from another account can't carry IDs that clash.
 */
export const NATURAL_KEY_TABLES = [
  'attendance_marks',
  'habit_checkins',
  'syllabus_progress',
  'user_preferences',
] as const satisfies readonly PersonalTable[];

export type NaturalKeyTable = (typeof NATURAL_KEY_TABLES)[number];

/**
 * The parts of each natural key, joined with "|" into the UUID v5 name (spec 4.4.3).
 * `user_id` is the signed-in person; user_preferences uses the user ID itself as its row ID.
 */
export const NATURAL_KEYS = {
  attendance_marks: ['user_id', 'subject_id', 'date'],
  habit_checkins: ['habit_id', 'date'],
  syllabus_progress: ['user_id', 'course_unit_id'],
} as const satisfies Record<Exclude<NaturalKeyTable, 'user_preferences'>, readonly string[]>;

const id: ExportColumn = { name: 'id', kind: 'uuid' };
const clientUpdatedAt: ExportColumn = { name: 'client_updated_at', kind: 'timestamp' };
const subjectId: ExportColumn = { name: 'subject_id', kind: 'uuid', references: 'subjects' };

function columns(...domain: ExportColumn[]): readonly ExportColumn[] {
  return [id, ...domain, clientUpdatedAt];
}

/**
 * Every personal table and its columns, in the order of spec 4.4.1. Each table comes after the
 * tables it references, so this is also the order the import writes in.
 */
export const EXPORT_TABLES: Readonly<Record<PersonalTable, readonly ExportColumn[]>> = {
  subjects: columns(
    { name: 'term_id', kind: 'uuid' },
    { name: 'course_id', kind: 'uuid' },
    { name: 'name', kind: 'text' },
    { name: 'code', kind: 'text' },
    { name: 'type', kind: 'text' },
    { name: 'target_percent', kind: 'integer' },
    { name: 'lecture_hours', kind: 'integer' },
    { name: 'credits', kind: 'decimal' },
    { name: 'color_index', kind: 'integer' },
    { name: 'archived_at', kind: 'timestamp' },
  ),
  attendance_marks: columns(
    subjectId,
    { name: 'date', kind: 'date' },
    { name: 'status', kind: 'text' },
    { name: 'sessions', kind: 'integer' },
  ),
  timetable_slots: columns(
    subjectId,
    { name: 'weekday', kind: 'integer' },
    { name: 'starts_at', kind: 'time' },
    { name: 'ends_at', kind: 'time' },
    { name: 'room', kind: 'text' },
  ),
  personal_events: columns(
    { name: 'starts_on', kind: 'date' },
    { name: 'ends_on', kind: 'date' },
    { name: 'kind', kind: 'text' },
    { name: 'title', kind: 'text' },
    { name: 'note', kind: 'text' },
  ),
  assessments: columns(
    subjectId,
    { name: 'title', kind: 'text' },
    { name: 'scored', kind: 'decimal' },
    { name: 'max_marks', kind: 'decimal' },
    { name: 'weight_percent', kind: 'decimal' },
    { name: 'assessed_on', kind: 'date' },
  ),
  course_results: columns(
    { name: 'term_id', kind: 'uuid' },
    subjectId,
    { name: 'letter', kind: 'text' },
    { name: 'grade_points', kind: 'decimal' },
    { name: 'credits', kind: 'decimal' },
  ),
  focus_sessions: columns(
    { name: 'date', kind: 'date' },
    { name: 'started_at', kind: 'timestamp' },
    { name: 'kind', kind: 'text' },
    subjectId,
    { name: 'planned_seconds', kind: 'integer' },
    { name: 'actual_seconds', kind: 'integer' },
    { name: 'completed', kind: 'boolean' },
  ),
  habits: columns(
    { name: 'title', kind: 'text' },
    { name: 'weekdays', kind: 'integer_list' },
    { name: 'position', kind: 'integer' },
    { name: 'archived_at', kind: 'timestamp' },
  ),
  habit_checkins: columns(
    { name: 'habit_id', kind: 'uuid', references: 'habits' },
    { name: 'date', kind: 'date' },
  ),
  board_columns: columns(
    { name: 'title', kind: 'text' },
    { name: 'position', kind: 'integer' },
    { name: 'is_done', kind: 'boolean' },
  ),
  board_cards: columns(
    { name: 'column_id', kind: 'uuid', references: 'board_columns' },
    { name: 'title', kind: 'text' },
    { name: 'notes', kind: 'text' },
    { name: 'due_on', kind: 'date' },
    { name: 'priority', kind: 'text' },
    { name: 'position', kind: 'integer' },
  ),
  reminders: columns(
    { name: 'title', kind: 'text' },
    { name: 'due_on', kind: 'date' },
    { name: 'remind_at', kind: 'time' },
    { name: 'done_at', kind: 'timestamp' },
  ),
  syllabus_progress: columns(
    { name: 'course_unit_id', kind: 'uuid' },
    { name: 'covered_on', kind: 'date' },
  ),
  user_preferences: columns(
    { name: 'theme', kind: 'text' },
    { name: 'font', kind: 'text' },
    { name: 'motion_mode', kind: 'text' },
    { name: 'notification_prefs', kind: 'json' },
    { name: 'focus_settings', kind: 'json' },
    { name: 'home_layout', kind: 'json' },
  ),
};

/** The file name of a table in the zip. */
export function exportFileNameOf(table: PersonalTable): string {
  return `${table}.csv`;
}
