// Spec 0.3: docs/traceability.md maps every requirement ID to its tests and to the stage that
// delivered it. Runs in CI (pnpm check:traceability). It fails when:
// - a row's ID doesn't have the 0.3 shape (AREA-T-NNN), or appears in two rows;
// - a row's stage isn't a number from 0 to 10;
// - a row lists a test file that doesn't exist, or has no test whose name contains the ID;
// - a row lists a CI gate's file (a workflow, a Semgrep rule, a config a gate reads) that doesn't
//   mention the ID;
// - a row lists no file and doesn't start its Tests cell with "Manual check" (spec 0.3);
// - a test name carries an ID that has no row, so the table can't fall behind the tests.
//
// Test names: the title of test(), it() or describe() (Vitest, node:test, Playwright) in a
// *.test.* or *.spec.* file, and any string literal in a pgTAP *.test.sql file (its assertion
// descriptions). Skipped tests (.skip, .todo, .fixme) don't count. Fixtures don't count.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const ID = /\b[A-Z][A-Z0-9]*-[FNSPU]-\d{3}\b/g;
const ID_ONLY = /^[A-Z][A-Z0-9]*-[FNSPU]-\d{3}$/;
const SKIP_DIRS = new Set([
  'node_modules',
  '.git',
  '.next',
  '.turbo',
  '.lighthouseci',
  'coverage',
  'dist',
  'storybook-static',
  'fixtures',
  'test-results',
  'playwright-report',
]);
const TEST_FILE = /\.(test|spec)\.(m?[jt]sx?|c?js|sql)$/;
// test('...'), it("..."), describe(`...`), test.describe('...'); not .skip, .todo or .fixme.
const JS_TITLE =
  /\b(?:test|it|describe)(?:\.(?:only|describe|serial|parallel|concurrent|step))*\s*\(\s*(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
const SQL_LITERAL = /'((?:[^']|'')*)'/g;

/**
 * The test names in one file.
 * @param {string} file its path (the extension decides how it is read) @param {string} text
 * @returns {string[]}
 */
export function testNames(file, text) {
  const pattern = file.endsWith('.sql') ? SQL_LITERAL : JS_TITLE;
  const group = file.endsWith('.sql') ? 1 : 2;
  return [...text.matchAll(pattern)].map((m) => m[group] ?? '');
}

/**
 * Every test file below root (repository-relative, with forward slashes). tools/ holds Semgrep's
 * deliberately bad test cases, not tests.
 * @param {string} root @param {string} [dir]
 * @returns {string[]}
 */
export function findTestFiles(root, dir = root) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (entry.isDirectory())
      return SKIP_DIRS.has(entry.name) || rel === 'tools' ? [] : findTestFiles(root, full);
    return TEST_FILE.test(entry.name) ? [rel] : [];
  });
}

/**
 * @typedef {{ id: string, tests: string, stage: string, line: number }} Row
 */

/**
 * The rows of every table in the file whose header has ID, Tests and Stage columns.
 * @param {string} markdown
 * @returns {Row[]}
 */
export function readRows(markdown) {
  /** @type {Row[]} */
  const rows = [];
  /** @type {Record<string, number> | null} */
  let columns = null;
  for (const [index, raw] of markdown.split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line.startsWith('|')) {
      columns = null;
      continue;
    }
    const cells = line
      .slice(1, line.endsWith('|') ? -1 : undefined)
      .split('|')
      .map((c) => c.trim());
    if (/^\|[\s|:-]+\|?$/.test(line)) continue;
    if (columns === null) {
      const names = cells.map((c) => c.toLowerCase());
      const [id, tests, stage] = ['id', 'tests', 'stage'].map((n) => names.indexOf(n));
      columns =
        id !== undefined && tests !== undefined && stage !== undefined && id >= 0 && tests >= 0
          ? { id, tests, stage }
          : { id: -1, tests: -1, stage: -1 };
      continue;
    }
    if (columns.id < 0) continue;
    rows.push({
      id: (cells[columns.id] ?? '').replaceAll('`', ''),
      tests: cells[columns.tests] ?? '',
      stage: cells[columns.stage] ?? '',
      line: index + 1,
    });
  }
  return rows;
}

/**
 * Checks the table against the tests.
 * @param {string} markdown docs/traceability.md
 * @param {(rel: string) => string | null} readTest a test file's text, or null when it's missing
 * @param {string[]} testFiles every test file, for the reverse check
 * @returns {{ problems: string[], rows: number }}
 */
export function checkTraceability(markdown, readTest, testFiles) {
  const rows = readRows(markdown);
  /** @type {string[]} */
  const problems = [];
  /** @type {Map<string, number>} */
  const seen = new Map();
  /** @type {Map<string, string[]>} */
  const namesCache = new Map();
  /** @param {string} rel */
  const namesOf = (rel) => {
    if (!namesCache.has(rel)) {
      const text = readTest(rel);
      namesCache.set(rel, text === null ? [] : testNames(rel, text));
    }
    return namesCache.get(rel) ?? [];
  };

  for (const row of rows) {
    const at = `docs/traceability.md:${String(row.line)}`;
    if (!ID_ONLY.test(row.id)) {
      problems.push(`${at}: "${row.id}" isn't a requirement ID (AREA-T-NNN, spec 0.3)`);
      continue;
    }
    const first = seen.get(row.id);
    if (first !== undefined)
      problems.push(`${at}: ${row.id} already has a row (line ${String(first)})`);
    else seen.set(row.id, row.line);
    if (!/^(?:[0-9]|10)$/.test(row.stage.replace(/\s*\(.*\)$/, '')))
      problems.push(`${at}: ${row.id}'s stage "${row.stage}" isn't a number from 0 to 10`);
    if (/^manual check\b/i.test(row.tests)) continue;
    const files = [...row.tests.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? '');
    if (files.length === 0)
      problems.push(`${at}: ${row.id} lists no test file and isn't marked "Manual check"`);
    for (const rel of files) {
      const text = readTest(rel);
      if (text === null) problems.push(`${at}: ${row.id}: \`${rel}\` doesn't exist`);
      else if (!TEST_FILE.test(rel)) {
        if (!text.includes(row.id))
          problems.push(`${at}: ${row.id}: \`${rel}\` (a CI gate's file) doesn't mention it`);
      } else if (!namesOf(rel).some((name) => name.includes(row.id)))
        problems.push(`${at}: ${row.id}: no test in \`${rel}\` names it`);
    }
  }

  /** @type {Map<string, Set<string>>} */
  const fromTests = new Map();
  for (const rel of testFiles)
    for (const name of namesOf(rel))
      for (const [id] of name.matchAll(ID)) {
        const files = fromTests.get(id) ?? new Set();
        files.add(rel);
        fromTests.set(id, files);
      }
  for (const [id, files] of [...fromTests].sort(([a], [b]) => a.localeCompare(b)))
    if (!seen.has(id))
      problems.push(`${id} is named by tests in ${[...files].sort().join(', ')} but has no row`);
  return { problems, rows: rows.length };
}

if (import.meta.main) {
  const root = path.resolve(import.meta.dirname, '..');
  /** @param {string} rel */
  const read = (rel) => {
    if (rel.includes('..') || path.isAbsolute(rel)) return null;
    try {
      return readFileSync(path.join(root, rel), 'utf8');
    } catch {
      return null;
    }
  };
  const markdown = read('docs/traceability.md') ?? '';
  const { problems, rows } = checkTraceability(markdown, read, findTestFiles(root));
  if (rows === 0) problems.unshift('docs/traceability.md has no table with ID, Tests and Stage');
  if (problems.length > 0) {
    process.stderr.write(
      `Traceability (spec 0.3): fix the row or the test name:\n${problems.join('\n')}\n`,
    );
    process.exit(1);
  }
  process.stdout.write(
    `Traceability: ${String(rows)} IDs, each with a named test or a manual check.\n`,
  );
}
