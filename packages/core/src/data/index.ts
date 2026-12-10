// Data rights (DATA, spec 8.13): the export format, the import plan and account deletion rules.
export {
  EXPORT_FORMAT,
  EXPORT_TABLES,
  NATURAL_KEY_TABLES,
  NATURAL_KEYS,
  PERSONAL_TABLES,
  exportFileNameOf,
  type ColumnKind,
  type ExportColumn,
  type NaturalKeyTable,
  type PersonalTable,
} from './catalogue';
export { canonicalCell, decodeCell, encodeCell, type DecodedCell } from './cells';
export { guardCsvCell, unguardCsvCell } from './csv-guard';
export {
  ACCOUNT_DELETION,
  DAILY_JOB,
  deletionDueAt,
  isDeleteConfirmation,
  isDeletionDue,
  isRecentlyAuthenticated,
  scheduledDeletion,
  type AuthMethodReference,
} from './deletion';
export {
  EXPORT_PROFILE_FIELDS,
  buildExportManifest,
  exportTable,
  exportZipName,
  type ExportManifest,
  type ExportRow,
} from './export';
export {
  DATA_ERRORS,
  IMPORT_LIMITS,
  checkImportFileSize,
  classifyImportFile,
  isReadableManifest,
  matchesExportHeader,
  planImport,
  type Conflict,
  type ImportContext,
  type ImportFile,
  type ImportFileKind,
  type ImportMode,
  type ImportPlan,
  type Row,
  type SkipReason,
  type SkippedRow,
  type TablePlan,
  type ValidationResult,
} from './import';
export { localDate, nextDailyTime, type DailyTime } from './time';
