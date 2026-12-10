// DATA-F-002: reading an export back in. The data feature (Stage 8 TG9) unzips and parses the
// files (fflate, papaparse with `header: true`), then shows the plan from planImport as the
// preview: rows per table, rows skipped with reasons, and conflicts. Applying it is one local
// write per row (spec 4.4.4), so client_updated_at becomes the time of the import and the rows
// sync like any other change.

import {
  EXPORT_FORMAT,
  EXPORT_TABLES,
  NATURAL_KEYS,
  PERSONAL_TABLES,
  exportFileNameOf,
  type PersonalTable,
} from './catalogue';
import { canonicalCell, decodeCell } from './cells';

export const IMPORT_LIMITS = {
  /** DATA-F-002: at most 10 MB per file (a zip counts as one file, and so does each entry). */
  maxFileBytes: 10 * 1024 * 1024,
} as const;

export const DATA_ERRORS = {
  notAnExport: 'DATA-851',
  rowsSkipped: 'DATA-852',
  tooLarge: 'DATA-853',
} as const;

export type ImportFileKind =
  { kind: 'table'; table: PersonalTable } | { kind: 'manifest' } | { kind: 'readme' };

/** What a chosen file or zip entry is, by its name. Null means it isn't part of an export. */
export function classifyImportFile(path: string): ImportFileKind | null {
  const name = path
    .slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
    .toLowerCase();
  if (name === 'profile.json') {
    return { kind: 'manifest' };
  }
  if (name === 'readme.txt') {
    return { kind: 'readme' };
  }
  const table = PERSONAL_TABLES.find((candidate) => exportFileNameOf(candidate) === name);
  return table === undefined ? null : { kind: 'table', table };
}

export function checkImportFileSize(bytes: number): typeof DATA_ERRORS.tooLarge | null {
  return bytes > IMPORT_LIMITS.maxFileBytes ? DATA_ERRORS.tooLarge : null;
}

/**
 * True when a CSV header is exactly the table's documented columns, in any order (SEC-S-007:
 * unknown columns are refused). A byte-order mark and spaces around names are ignored, because
 * spreadsheet apps add them when a file is saved again.
 */
export function matchesExportHeader(table: PersonalTable, header: readonly string[]): boolean {
  const names = header.map((name, index) =>
    (index === 0 ? name.replace(/^\uFEFF/, '') : name).trim(),
  );
  const expected = EXPORT_TABLES[table].map((column) => column.name);
  return (
    names.length === expected.length &&
    new Set(names).size === names.length &&
    expected.every((name) => names.includes(name))
  );
}

/** Reads profile.json. False when it isn't an Attendo export, or is a newer format version. */
export function isReadableManifest(text: string): boolean {
  try {
    const manifest = JSON.parse(text) as unknown;
    return (
      typeof manifest === 'object' &&
      manifest !== null &&
      'format' in manifest &&
      'version' in manifest &&
      manifest.format === EXPORT_FORMAT.name &&
      typeof manifest.version === 'number' &&
      Number.isInteger(manifest.version) &&
      manifest.version >= 1 &&
      manifest.version <= EXPORT_FORMAT.version
    );
  } catch {
    return false;
  }
}

/** "Merge" (default): the newer `client_updated_at` wins. "Replace this table": the file wins. */
export type ImportMode = 'merge' | 'replace';

export interface ImportFile {
  /** Shown next to skipped rows. */
  name: string;
  table: PersonalTable;
  /** Rows as papaparse reads them with `header: true`, header already checked. */
  rows: readonly Readonly<Record<string, string | undefined>>[];
}

export type Row = Record<string, unknown>;

export type ValidationResult = { ok: true; row: Row } | { ok: false; column: string | null };

export interface ImportContext {
  userId: string;
  /** The table's Zod schema from packages/db (DATA-F-002), wrapped to report the first bad column. */
  validate: (table: PersonalTable, row: Row) => ValidationResult;
  /** UUID v5 of a natural-key name in the namespace of spec 4.4.3 (packages/core ids). */
  uuidV5: (name: string) => string;
}

export type SkipReason =
  /** A cell isn't the documented kind, such as "maybe" in a boolean column. */
  | { code: 'bad_value'; column: string }
  /** The row breaks a rule of the table, such as a title over its length. */
  | { code: 'not_valid'; column: string | null }
  /** The same row appears again with an older or equal `client_updated_at`. */
  | { code: 'duplicate' }
  /** It points at a subject, habit or board column that won't exist after the import. */
  | { code: 'missing_parent'; column: string };

export interface SkippedRow {
  file: string;
  /** The data row's number in its file, counting from 1 below the header. */
  row: number;
  reason: SkipReason;
}

export interface Conflict {
  id: string;
  /** Which copy is kept: the file's, or the one already on this device. */
  winner: 'file' | 'device';
}

export interface TablePlan {
  table: PersonalTable;
  mode: ImportMode;
  /** Rows to write, each validated and owned by the signed-in person. */
  upserts: Row[];
  /** Row IDs to soft-delete ("Replace this table" only). */
  deletes: string[];
  counts: {
    inFile: number;
    added: number;
    updated: number;
    unchanged: number;
    keptOnDevice: number;
    removed: number;
    skipped: number;
  };
  conflicts: Conflict[];
  skipped: SkippedRow[];
}

export interface ImportPlan {
  /** Only the tables that had a file, in write order (parents first). */
  tables: TablePlan[];
  /** Some rows were skipped: show DATA-852 with the list. */
  hasSkipped: boolean;
}

interface Candidate {
  row: Row;
  file: string;
  number: number;
}

/**
 * Works out what an import would change, without changing anything.
 *
 * A row deleted on this device counts as absent, so importing an export brings it back
 * (journey 12). Natural-key IDs are recomputed for the signed-in person (spec 4.4.3), and every
 * reference is checked against what each parent table will hold after the import.
 */
export function planImport(input: {
  files: readonly ImportFile[];
  /** Every row on this device per table, soft-deleted ones included. */
  device: Readonly<Partial<Record<PersonalTable, readonly Readonly<Row>[]>>>;
  modes?: Readonly<Partial<Record<PersonalTable, ImportMode>>>;
  context: ImportContext;
}): ImportPlan {
  const liveAfterImport = new Map<PersonalTable, Set<string>>();
  const tables: TablePlan[] = [];

  for (const table of PERSONAL_TABLES) {
    const live = new Map<string, Readonly<Row>>();
    for (const row of input.device[table] ?? []) {
      if (row.deleted_at === null || row.deleted_at === undefined) {
        live.set(String(row.id), row);
      }
    }
    const files = input.files.filter((file) => file.table === table);
    if (files.length === 0) {
      liveAfterImport.set(table, new Set(live.keys()));
      continue;
    }
    const plan = planTable(table, files, live, input.modes?.[table] ?? 'merge', {
      context: input.context,
      liveAfterImport,
    });
    tables.push(plan);
    const after = new Set(live.keys());
    for (const id of plan.deletes) {
      after.delete(id);
    }
    for (const row of plan.upserts) {
      after.add(String(row.id));
    }
    liveAfterImport.set(table, after);
  }

  return { tables, hasSkipped: tables.some((plan) => plan.skipped.length > 0) };
}

function planTable(
  table: PersonalTable,
  files: readonly ImportFile[],
  live: ReadonlyMap<string, Readonly<Row>>,
  mode: ImportMode,
  env: { context: ImportContext; liveAfterImport: ReadonlyMap<PersonalTable, Set<string>> },
): TablePlan {
  const plan: TablePlan = {
    table,
    mode,
    upserts: [],
    deletes: [],
    counts: {
      inFile: 0,
      added: 0,
      updated: 0,
      unchanged: 0,
      keptOnDevice: 0,
      removed: 0,
      skipped: 0,
    },
    conflicts: [],
    skipped: [],
  };
  const candidates = new Map<string, Candidate>();
  // IDs named by the file, even on rows that were skipped: "Replace" never removes those.
  const named = new Set<string>();
  const skip = (file: string, number: number, reason: SkipReason): void => {
    plan.skipped.push({ file, row: number, reason });
  };

  for (const file of files) {
    file.rows.forEach((raw, index) => {
      plan.counts.inFile += 1;
      const number = index + 1;
      const read = readRow(table, raw, env.context);
      if (read.id !== null) {
        named.add(read.id);
      }
      if (!read.ok) {
        skip(file.name, number, read.reason);
        return;
      }
      const missing = EXPORT_TABLES[table].find((column) => {
        const value = read.row[column.name];
        return (
          column.references !== undefined &&
          value !== null &&
          env.liveAfterImport.get(column.references)?.has(value as string) !== true
        );
      });
      if (missing !== undefined) {
        skip(file.name, number, { code: 'missing_parent', column: missing.name });
        return;
      }
      const id = String(read.row.id);
      const earlier = candidates.get(id);
      if (earlier !== undefined) {
        if (updatedAt(read.row) > updatedAt(earlier.row)) {
          skip(earlier.file, earlier.number, { code: 'duplicate' });
        } else {
          skip(file.name, number, { code: 'duplicate' });
          return;
        }
      }
      candidates.set(id, { row: read.row, file: file.name, number });
    });
  }

  for (const [id, { row }] of candidates) {
    const onDevice = live.get(id);
    if (onDevice === undefined) {
      plan.counts.added += 1;
      plan.upserts.push(row);
    } else if (sameContent(table, row, onDevice)) {
      plan.counts.unchanged += 1;
    } else if (mode === 'replace') {
      plan.counts.updated += 1;
      plan.upserts.push(row);
    } else if (updatedAt(row) > updatedAt(onDevice)) {
      plan.counts.updated += 1;
      plan.upserts.push(row);
      plan.conflicts.push({ id, winner: 'file' });
    } else {
      plan.counts.keptOnDevice += 1;
      plan.conflicts.push({ id, winner: 'device' });
    }
  }

  if (mode === 'replace') {
    for (const id of live.keys()) {
      if (!candidates.has(id) && !named.has(id)) {
        plan.deletes.push(id);
      }
    }
    plan.counts.removed = plan.deletes.length;
  }
  plan.counts.skipped = plan.skipped.length;
  return plan;
}

type ReadResult =
  { ok: true; id: string; row: Row } | { ok: false; id: string | null; reason: SkipReason };

/** Decodes the cells, settles the row ID, then runs the table's validator. */
function readRow(
  table: PersonalTable,
  raw: Readonly<Record<string, string | undefined>>,
  context: ImportContext,
): ReadResult {
  const columns = EXPORT_TABLES[table];
  // Best effort, so "Replace" keeps a device row whose file copy has a bad cell.
  const fileId = decodeCell('uuid', raw.id ?? '');
  const namedId = fileId.ok && typeof fileId.value === 'string' ? fileId.value : null;
  const unknown = Object.keys(raw).find((key) => !columns.some((column) => column.name === key));
  if (unknown !== undefined) {
    return { ok: false, id: namedId, reason: { code: 'bad_value', column: unknown } };
  }
  const row: Row = {};
  for (const column of columns) {
    const decoded = decodeCell(column.kind, raw[column.name] ?? '');
    if (!decoded.ok) {
      return { ok: false, id: namedId, reason: { code: 'bad_value', column: column.name } };
    }
    row[column.name] = decoded.value;
  }
  row.user_id = context.userId;
  row.deleted_at = null;

  const id = rowId(table, row, context);
  if (!id.ok) {
    return { ok: false, id: null, reason: { code: 'not_valid', column: id.column } };
  }
  row.id = id.value;
  const validated = context.validate(table, row);
  if (!validated.ok) {
    return { ok: false, id: id.value, reason: { code: 'not_valid', column: validated.column } };
  }
  return { ok: true, id: id.value, row: { ...validated.row, id: id.value } };
}

function rowId(
  table: PersonalTable,
  row: Row,
  context: ImportContext,
): { ok: true; value: string } | { ok: false; column: string } {
  if (table === 'user_preferences') {
    return { ok: true, value: context.userId };
  }
  if (table in NATURAL_KEYS) {
    const parts = NATURAL_KEYS[table as keyof typeof NATURAL_KEYS];
    const missing = parts.find((part) => row[part] === null);
    if (missing !== undefined) {
      return { ok: false, column: missing };
    }
    return { ok: true, value: context.uuidV5(parts.map((part) => String(row[part])).join('|')) };
  }
  return typeof row.id === 'string' ? { ok: true, value: row.id } : { ok: false, column: 'id' };
}

function updatedAt(row: Readonly<Row>): number {
  const value = row.client_updated_at;
  const ms = typeof value === 'string' ? Date.parse(value) : Number.NaN;
  return Number.isFinite(ms) ? ms : Number.NEGATIVE_INFINITY;
}

/** Same values in every documented column except the ID and `client_updated_at`. */
function sameContent(table: PersonalTable, a: Readonly<Row>, b: Readonly<Row>): boolean {
  return EXPORT_TABLES[table]
    .filter((column) => column.name !== 'id' && column.name !== 'client_updated_at')
    .every(
      (column) =>
        canonicalCell(column.kind, a[column.name]) === canonicalCell(column.kind, b[column.name]),
    );
}
