// A small RFC 4180 CSV reader for the seed files (spec 6.9). Written by hand so the seed script
// needs no dependency (rule 0.4.5): quoted fields, doubled quotes, commas and line breaks inside
// quotes, CRLF or LF line endings, and an optional UTF-8 byte order mark.

/** One problem in one seed file, reported as `seed/<file>:<line>: <message>`. */
export interface Problem {
  file: string;
  line: number;
  message: string;
}

export class SeedError extends Error {
  readonly problems: readonly Problem[];

  constructor(problems: readonly Problem[]) {
    super(problems.map(formatProblem).join('\n'));
    this.name = 'SeedError';
    this.problems = problems;
  }
}

export function formatProblem(problem: Problem): string {
  return `seed/${problem.file}:${String(problem.line)}: ${problem.message}`;
}

/** A parsed record and the line it starts on (1-based, so the header is line 1). */
export interface CsvRecord {
  line: number;
  fields: string[];
}

/** Parses CSV text into records. Throws a SeedError on a malformed quote. */
export function parseCsv(file: string, text: string): CsvRecord[] {
  const input = text.startsWith('﻿') ? text.slice(1) : text;
  const records: CsvRecord[] = [];
  let fields: string[] = [];
  let field = '';
  let line = 1;
  let recordLine = 1;
  let i = 0;
  let quoted = false;
  let atFieldStart = true;

  const endField = (): void => {
    fields.push(field);
    field = '';
    atFieldStart = true;
  };
  const endRecord = (): void => {
    endField();
    records.push({ line: recordLine, fields });
    fields = [];
  };

  while (i < input.length) {
    const char = input.charAt(i);
    if (quoted) {
      if (char === '"') {
        if (input.charAt(i + 1) === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        i += 1;
        const next = input.charAt(i);
        if (next !== ',' && next !== '\n' && next !== '\r' && next !== '') {
          throw new SeedError([
            { file, line, message: 'a closing quote must end the field' },
          ]);
        }
        continue;
      }
      if (char === '\n') line += 1;
      field += char;
      i += 1;
      continue;
    }
    if (char === '"') {
      if (!atFieldStart) {
        throw new SeedError([
          { file, line, message: 'a quote inside an unquoted field; quote the whole field' },
        ]);
      }
      quoted = true;
      atFieldStart = false;
      i += 1;
      continue;
    }
    if (char === ',') {
      endField();
      i += 1;
      continue;
    }
    if (char === '\r' || char === '\n') {
      i += char === '\r' && input.charAt(i + 1) === '\n' ? 2 : 1;
      endRecord();
      line += 1;
      recordLine = line;
      continue;
    }
    field += char;
    atFieldStart = false;
    i += 1;
  }

  if (quoted) {
    throw new SeedError([{ file, line: recordLine, message: 'a quoted field is never closed' }]);
  }
  // A final record without a line break, but not the empty one after a trailing line break.
  if (fields.length > 0 || field !== '' || !atFieldStart) endRecord();
  return records;
}

/** A data row keyed by column name, with the line it starts on. */
export interface CsvRow {
  line: number;
  values: Record<string, string>;
}

/**
 * Parses a seed file whose header must be exactly `columns`, in that order. Rows with the wrong
 * number of fields are reported and skipped.
 */
export function readTable(
  file: string,
  text: string,
  columns: readonly string[],
  problems: Problem[],
): CsvRow[] {
  const [header, ...records] = parseCsv(file, text);
  const expected = columns.join(',');
  const actual = header?.fields.join(',') ?? '';
  if (actual !== expected) {
    problems.push({
      file,
      line: 1,
      message: `the header must be "${expected}", found "${actual}"`,
    });
    return [];
  }
  const rows: CsvRow[] = [];
  for (const record of records) {
    if (record.fields.length !== columns.length) {
      problems.push({
        file,
        line: record.line,
        message: `expected ${String(columns.length)} fields, found ${String(record.fields.length)}`,
      });
      continue;
    }
    const values: Record<string, string> = {};
    columns.forEach((column, index) => {
      values[column] = record.fields[index] ?? '';
    });
    rows.push({ line: record.line, values });
  }
  return rows;
}
