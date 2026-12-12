// SQL text for the generated seed files: literals, deterministic IDs and idempotent upserts.
// Values are written as literals because the seed runs as plain SQL files (spec 6.9); every
// string goes through quote(), so no CSV text can break out of its literal (SEC-S-008).
import { createHash } from 'node:crypto';

/** The UUID v5 namespace of spec 4.4.3, also used for seed rows (names start with "seed|"). */
export const ID_NAMESPACE = '6f9619ff-8b86-4d11-b42d-00c04fc964ff';

function uuidBytes(uuid: string): Buffer {
  const hex = uuid.replaceAll('-', '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) throw new Error(`not a UUID: ${uuid}`);
  return Buffer.from(hex, 'hex');
}

/** RFC 9562 UUID version 5: SHA-1 of the namespace bytes and the UTF-8 name. */
export function uuidV5(name: string, namespace: string = ID_NAMESPACE): string {
  const hash = createHash('sha1')
    .update(uuidBytes(namespace))
    .update(Buffer.from(name, 'utf8'))
    .digest();
  const bytes = hash.subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

/** A stable ID for a seed row, from its table and natural key: `seed|<table>|<key parts>`. */
export function seedId(table: string, ...key: string[]): string {
  return uuidV5(['seed', table, ...key].join('|'));
}

/** A quoted SQL string literal, or null. */
export function quote(value: string | null): string {
  if (value === null) return 'null';
  if (value.includes('\u0000')) throw new Error('a seed value contains a NUL character');
  return `'${value.replaceAll("'", "''")}'`;
}

/** A numeric literal, or null. Only finite numbers are accepted. */
export function num(value: number | null): string {
  if (value === null) return 'null';
  if (!Number.isFinite(value)) throw new Error(`not a finite number: ${String(value)}`);
  return String(value);
}

export function smallintArray(values: readonly number[] | null): string {
  if (values === null) return 'null';
  if (values.length === 0) return "'{}'::smallint[]";
  return `array[${values.map(num).join(', ')}]::smallint[]`;
}

export function textArray(values: readonly string[]): string {
  if (values.length === 0) return "'{}'::text[]";
  return `array[${values.map(quote).join(', ')}]::text[]`;
}

export function jsonb(value: unknown): string {
  return `${quote(JSON.stringify(value))}::jsonb`;
}

/** Table and column names are code constants; this refuses anything but a plain identifier. */
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

/**
 * `insert ... on conflict (id) do update` for rows whose first column is `id`, so running a
 * file twice leaves the same rows (spec 6.9).
 */
export function upsert(
  table: string,
  columns: readonly string[],
  rows: readonly (readonly string[])[],
): string {
  for (const name of [table, ...columns]) {
    if (!IDENTIFIER.test(name)) throw new Error(`not a plain SQL identifier: ${name}`);
  }
  if (columns[0] !== 'id') throw new Error('the first column of an upsert must be id');
  for (const row of rows) {
    if (row.length !== columns.length) throw new Error(`a ${table} row has the wrong width`);
  }
  if (rows.length === 0) return '';
  const values = rows.map((row) => `  (${row.join(', ')})`).join(',\n');
  const updates = columns
    .slice(1)
    .map((column) => `  ${column} = excluded.${column}`)
    .join(',\n');
  return [
    // Owner-approved Semgrep exception (12 Dec 2026, Stage 1 TG3): this generator writes the
    // committed seed files (spec 6.9, plan D5) on a developer's machine. Values are literals from
    // quote(), num() and jsonb(); names pass IDENTIFIER; nothing here runs at request time.
    // nosemgrep: tools.semgrep.attendo-no-string-built-sql
    `insert into public.${table} (${columns.join(', ')})`,
    'values',
    values,
    'on conflict (id) do update set',
    `${updates};`,
  ].join('\n');
}
