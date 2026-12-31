// Public entry of @attendo/db: the database types, generated from supabase/migrations by
// `pnpm db:types` (spec 4.2). Never edit types.gen.ts by hand; CI fails if it drifts.
export type {
  CompositeTypes,
  Database,
  Enums,
  Json,
  Tables,
  TablesInsert,
  TablesUpdate,
} from './types.gen';
export { Constants } from './types.gen';

// The synced rows as they travel to and from sync_push and sync_pull (spec 4.4, SEC-S-007).
// Strict Zod schemas that mirror the column checks.
export { attendanceMarkRowSchema } from './schemas/attendance-marks';
export type { AttendanceMarkRow } from './schemas/attendance-marks';
export { idSchema, timestampSchema } from './schemas/common';
export { personalEventRowSchema } from './schemas/personal-events';
export type { PersonalEventRow } from './schemas/personal-events';
export { SUBJECT_TYPES, subjectRowSchema } from './schemas/subjects';
export type { SubjectRow } from './schemas/subjects';
export { timetableSlotRowSchema } from './schemas/timetable-slots';
export type { TimetableSlotRow } from './schemas/timetable-slots';
export {
  FONTS,
  HOME_CARDS,
  MOTION_MODES,
  THEMES,
  focusSettingsSchema,
  homeLayoutSchema,
  notificationPrefsSchema,
  userPreferencesDefaults,
  userPreferencesRowSchema,
} from './schemas/user-preferences';
export type {
  FocusSettings,
  HomeLayout,
  NotificationPrefs,
  PreferenceValues,
  UserPreferencesRow,
} from './schemas/user-preferences';
