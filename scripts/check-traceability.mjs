// Spec 0.3: docs/traceability.md maps every requirement ID to its tests and to the stage that
// delivered it. Runs in CI (pnpm check:traceability). It fails when:
// - a row's ID doesn't have the 0.3 shape (AREA-T-NNN), or appears in two rows;
// - a row's stage isn't a number from 0 to 10;
// - a row lists a test file that doesn't exist, or has no test whose name contains the ID;
// - a row lists one of the CI gates' files (GATE_FILE: a workflow, a Semgrep rule, the Lighthouse
//   or Next.js config) that doesn't mention the ID, or any other file that isn't a test;
// - a row lists no file and isn't "Manual check: <how>" (spec 0.3);
// - a test name carries an ID that has no row, so the table can't fall behind the tests.
//
// Test names: the title of test(), it() or describe() (Vitest, node:test, Playwright) in a
// *.test.* or *.spec.* file, and the string literals of a pgTAP *.test.sql file (its assertion
// descriptions). Disabled tests prove nothing, so these don't count: comments, .skip, .todo and
// .fixme calls, suites skipped with describe.skip, a { skip } or { todo } option, and pgTAP's
// skip() and todo_start() ... todo_end(). Fixtures don't count.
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
/** The only non-test files a row may list: where a CI gate's rule or step lives. */
export const GATE_FILE =
  /^(?:\.github\/workflows\/[\w.-]+\.ya?ml|tools\/semgrep\/[\w.-]+\.ya?ml|lighthouserc\.cjs|apps\/web\/next\.config\.ts)$/;
const MANUAL = /^manual check\b/i;
const MANUAL_WITH_HOW = /^manual check\s*:\s*\S/i;

// A call head that isn't a property of something else (so not ID.test(...)).
const HEAD = String.raw`(?<![\w$.])`;
const CHAIN = String.raw`(?:\.(?:only|describe|serial|parallel|concurrent|step))*`;
// test('...'), it("..."), describe(`...`), test.describe('...'); not .skip, .todo or .fixme.
const JS_TITLE = new RegExp(
  String.raw`${HEAD}(?:test|it|describe)${CHAIN}\s*\(\s*(['"\x60])((?:\\.|(?!\1)[^\\])*)\1`,
  'g',
);
// describe.skip(, test.describe.fixme(, describe.todo(: the whole suite is off.
const SKIPPED_SUITE = new RegExp(
  String.raw`${HEAD}(?:test\.)?describe\.(?:skip|todo|fixme)\s*(\()`,
  'dg',
);
// test('...', { skip: true }, fn) or { todo: '...' } (node:test); { skip: false } still runs.
const SKIP_OPTION = new RegExp(
  String.raw`${HEAD}(?:test|it|describe)${CHAIN}\s*(\()\s*(['"\x60])(?:\\.|(?!\2)[^\\])*\2\s*,\s*\{[^{}]*\b(?:skip|todo)\s*:(?!\s*false\b)`,
  'dg',
);
const SQL_LITERAL = /'((?:[^']|'')*)'/g;
const SQL_SKIP = /\bskip\s*(\()/dgi;

/** @param {string} text */
const blank = (text) => text.replace(/[^\n]/g, ' ');

/**
 * Blanks comments (and, in SQL, dollar-quoted bodies), keeping strings and every offset.
 * @param {string} text @param {'js' | 'sql'} language
 * @returns {string}
 */
export function blankComments(text, language) {
  let out = '';
  let i = 0;
  /** @type {string | null} */
  let quote = null;
  const quotes = language === 'js' ? ["'", '"', '\x60'] : ["'"];
  while (i < text.length) {
    const c = text[i] ?? '';
    if (quote !== null) {
      if (language === 'js' && c === '\\') {
        out += text.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (c === quote) quote = null;
      out += c;
      i += 1;
      continue;
    }
    const two = text.slice(i, i + 2);
    let stop = -1;
    if (two === (language === 'js' ? '//' : '--')) {
      const end = text.indexOf('\n', i);
      stop = end === -1 ? text.length : end;
    } else if (two === '/*') {
      const end = text.indexOf('*/', i + 2);
      stop = end === -1 ? text.length : end + 2;
    } else if (language === 'sql' && c === '$') {
      const tag = /^\$[A-Za-z_]*\$/.exec(text.slice(i))?.[0];
      if (tag !== undefined) {
        const end = text.indexOf(tag, i + tag.length);
        stop = end === -1 ? text.length : end + tag.length;
      }
    }
    if (stop !== -1) {
      out += blank(text.slice(i, stop));
      i = stop;
      continue;
    }
    if (quotes.includes(c)) quote = c;
    out += c;
    i += 1;
  }
  return out;
}

/**
 * The index of the parenthesis that closes the one at `open`, skipping strings.
 * @param {string} code @param {number} open
 */
function closingParen(code, open) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let i = open; i < code.length; i += 1) {
    const c = code[i];
    if (quote !== null) {
      if (c === '\\') i += 1;
      else if (c === quote) quote = null;
    } else if (c === "'" || c === '"' || c === '\x60') quote = c;
    else if (c === '(') depth += 1;
    else if (c === ')' && (depth -= 1) === 0) return i;
  }
  return code.length - 1;
}

/**
 * Blanks every call the pattern finds (group 1 is its opening parenthesis), arguments included.
 * @param {string} code @param {RegExp} pattern
 */
function blankCalls(code, pattern) {
  let out = code;
  for (const match of code.matchAll(pattern)) {
    const open = match.indices?.[1]?.[0];
    if (open === undefined) continue;
    const end = closingParen(code, open) + 1;
    out = out.slice(0, match.index) + blank(out.slice(match.index, end)) + out.slice(end);
  }
  return out;
}

/**
 * The test names in one file.
 * @param {string} file its path (the extension decides how it is read) @param {string} text
 * @returns {string[]}
 */
export function testNames(file, text) {
  if (file.endsWith('.sql')) {
    let code = blankCalls(blankComments(text, 'sql'), SQL_SKIP);
    code = code.replace(/\btodo_start\b[\s\S]*?(?:\btodo_end\b|$)/gi, blank);
    return [...code.matchAll(SQL_LITERAL)].map((m) => m[1] ?? '');
  }
  const code = blankCalls(blankCalls(blankComments(text, 'js'), SKIPPED_SUITE), SKIP_OPTION);
  return [...code.matchAll(JS_TITLE)].map((m) => m[2] ?? '');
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
    if (MANUAL.test(row.tests)) {
      if (!MANUAL_WITH_HOW.test(row.tests))
        problems.push(`${at}: ${row.id} says "Manual check" but not how: "Manual check: <how>"`);
      continue;
    }
    const files = [...row.tests.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? '');
    if (files.length === 0)
      problems.push(`${at}: ${row.id} lists no test file and isn't "Manual check: <how>"`);
    for (const rel of files) {
      const text = readTest(rel);
      if (text === null) problems.push(`${at}: ${row.id}: \`${rel}\` doesn't exist`);
      else if (!TEST_FILE.test(rel)) {
        if (!GATE_FILE.test(rel))
          problems.push(`${at}: ${row.id}: \`${rel}\` is neither a test file nor a CI gate's file`);
        else if (!text.includes(row.id))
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
