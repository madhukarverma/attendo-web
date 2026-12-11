// Proves the traceability check (spec 0.3, Stage 0 TG17).
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { checkTraceability, findTestFiles, readRows, testNames } from '../check-traceability.mjs';

const header = '| ID | Requirement | Tests | Stage |\n|---|---|---|---|\n';

/**
 * Builds a test call as source text, so this file's own source holds no test titles with IDs (the
 * real check scans it too).
 * @param {string} fn @param {string} title @param {string} [quote]
 */
const call = (fn, title, quote = "'") => `${fn}(${quote}${title}${quote}, () => {});`;

/** @param {Record<string, string>} files repository-relative path to text */
const reader = (files) => (/** @type {string} */ rel) => files[rel] ?? null;

const FILES = {
  'a/env.test.ts': [
    call('describe', 'SEC-S-002 env'),
    call('test', 'SEC-S-002 refuses a server value in client code'),
    call('it.skip', 'SEC-S-099 skipped tests prove nothing'),
    '// SEC-S-098 in a comment is not a test name',
  ].join('\n'),
  'supabase/tests/000.test.sql':
    "select ok(true, 'SEC-S-003 every table has RLS on');\n-- SEC-S-097",
  '.github/workflows/ci.yml': '- name: knip (PERF-N-014)\n',
};

describe('0.3 traceability check', () => {
  test('0.3 reads test names from test(), it() and describe(), not skipped tests or comments', () => {
    assert.deepEqual(testNames('a/env.test.ts', FILES['a/env.test.ts']), [
      'SEC-S-002 env',
      'SEC-S-002 refuses a server value in client code',
    ]);
    const playwright =
      call('test.describe', 'OPS-N-003 health', '`') + call('test', "a 'b' c", '"');
    assert.deepEqual(testNames('x.spec.ts', playwright), ['OPS-N-003 health', "a 'b' c"]);
  });

  test('0.3 disabled JavaScript tests prove nothing: comments, skipped suites, skip options', () => {
    const source = [
      `// ${call('test', 'SEC-S-001 a line comment')}`,
      `/* ${call('test', 'SEC-S-002 a block comment')} */`,
      `describe.skip('suite', () => { ${call('test', 'SEC-S-003 inside a skipped suite')} });`,
      `test.describe.fixme('suite', () => { ${call('test', 'SEC-S-004 a fixme suite')} });`,
      'test' + "('SEC-S-005 skip option', { skip: true }, () => {});",
      'describe' + "('SEC-S-006 todo option', { todo: 'later' }, () => {});",
      "ID.test('SEC-S-007 a regular expression, not a test');",
      'test' + "('SEC-S-008 runs', { skip: false }, () => {});",
      call('test', 'SEC-S-009 at https://example.com // not a comment'),
    ].join('\n');
    assert.deepEqual(testNames('a.test.ts', source), [
      'SEC-S-008 runs',
      'SEC-S-009 at https://example.com // not a comment',
    ]);
  });

  test('0.3 disabled pgTAP tests prove nothing: comments, skip(), todo blocks, SQL bodies', () => {
    const sql = [
      "-- select ok(true, 'SEC-S-001 commented out');",
      "/* select ok(true, 'SEC-S-002 block comment'); */",
      "select skip('SEC-S-003 skipped', 1);",
      "select todo_start('later'); select ok(false, 'SEC-S-004 expected to fail'); select todo_end();",
      "select throws_ok($$ insert into t values ('SEC-S-005 data') $$, '42501', 'SEC-S-006 denied');",
      "select ok(true, 'SEC-S-007 counts -- even with dashes');",
    ].join('\n');
    assert.deepEqual(testNames('t.test.sql', sql), [
      '42501',
      'SEC-S-006 denied',
      'SEC-S-007 counts -- even with dashes',
    ]);
  });

  test('0.3 reads pgTAP descriptions (string literals) from SQL tests', () => {
    assert.deepEqual(testNames('t.test.sql', FILES['supabase/tests/000.test.sql']), [
      'SEC-S-003 every table has RLS on',
    ]);
    assert.deepEqual(testNames('t.test.sql', "select is(x, 'it''s SEC-S-003', 'd')"), [
      "it''s SEC-S-003",
      'd',
    ]);
  });

  test('0.3 a table where each ID has a named test, a gate or a manual check passes', () => {
    const markdown = [
      '# Traceability',
      '',
      header +
        '| SEC-S-002 | Env | `a/env.test.ts` | 0 |\n' +
        '| SEC-S-003 | RLS | `supabase/tests/000.test.sql` | 0 |\n' +
        '| PERF-N-014 | knip | `.github/workflows/ci.yml` | 0 |\n' +
        '| SEC-S-030 | Threat model | Manual check: reviewer pass on `docs/x.md` | 0 (part: each stage) |',
    ].join('\n');
    const result = checkTraceability(markdown, reader(FILES), Object.keys(FILES));
    assert.deepEqual(result, { problems: [], rows: 4 });
  });

  test('0.3 fails on a missing file, an unnamed ID, a silent gate and a row with nothing', () => {
    const markdown =
      header +
      '| SEC-S-002 | Env | `a/missing.test.ts` | 0 |\n' +
      '| SEC-S-003 | RLS | `a/env.test.ts` | 0 |\n' +
      '| SEC-S-008 | SQL | `.github/workflows/ci.yml` | 0 |\n' +
      '| SEC-S-027 | Logs | Reviewed once | 0 |';
    const { problems } = checkTraceability(markdown, reader(FILES), []);
    assert.deepEqual(problems, [
      "docs/traceability.md:3: SEC-S-002: `a/missing.test.ts` doesn't exist",
      'docs/traceability.md:4: SEC-S-003: no test in `a/env.test.ts` names it',
      "docs/traceability.md:5: SEC-S-008: `.github/workflows/ci.yml` (a CI gate's file) doesn't mention it",
      'docs/traceability.md:6: SEC-S-027 lists no test file and isn\'t "Manual check: <how>"',
    ]);
  });

  test('0.3 refuses a file that is neither a test nor a gate, and a manual check that says nothing', () => {
    const files = { ...FILES, 'docs/ATTENDO_WEB_SPEC.md': 'SEC-S-002 and SEC-S-003' };
    const markdown =
      header +
      '| SEC-S-002 | Env | `docs/ATTENDO_WEB_SPEC.md` | 0 |\n' +
      '| SEC-S-030 | Threat model | Manual check | 0 |';
    const { problems } = checkTraceability(markdown, reader(files), []);
    assert.deepEqual(problems, [
      "docs/traceability.md:3: SEC-S-002: `docs/ATTENDO_WEB_SPEC.md` is neither a test file nor a CI gate's file",
      'docs/traceability.md:4: SEC-S-030 says "Manual check" but not how: "Manual check: <how>"',
    ]);
  });

  test('0.3 fails on a malformed ID, a repeated ID and a stage outside 0 to 10', () => {
    const markdown =
      header +
      '| SEC-002 | Bad | `a/env.test.ts` | 0 |\n' +
      '| SEC-S-002 | Env | `a/env.test.ts` | 11 |\n' +
      '| SEC-S-002 | Again | `a/env.test.ts` | 0 |';
    const { problems } = checkTraceability(markdown, reader(FILES), []);
    assert.deepEqual(problems, [
      'docs/traceability.md:3: "SEC-002" isn\'t a requirement ID (AREA-T-NNN, spec 0.3)',
      'docs/traceability.md:4: SEC-S-002\'s stage "11" isn\'t a number from 0 to 10',
      'docs/traceability.md:5: SEC-S-002 already has a row (line 4)',
    ]);
  });

  test('0.3 fails when a test names an ID that has no row', () => {
    const markdown = `${header}| SEC-S-002 | Env | \`a/env.test.ts\` | 0 |`;
    const { problems } = checkTraceability(markdown, reader(FILES), Object.keys(FILES));
    assert.deepEqual(problems, [
      'SEC-S-003 is named by tests in supabase/tests/000.test.sql but has no row',
    ]);
  });

  test('0.3 reads only tables with ID, Tests and Stage columns', () => {
    const markdown =
      '| Gate | Proven in |\n|---|---|\n| SEC-S-001 | TG13 |\n\n' +
      `${header}| \`OPS-N-007\` | Keep-alive | \`k.test.mjs\` | 0 |`;
    assert.deepEqual(readRows(markdown), [
      { id: 'OPS-N-007', tests: '`k.test.mjs`', stage: '0', line: 7 },
    ]);
  });

  describe('0.3 finding test files', () => {
    /** @type {string} */
    let root;
    before(() => {
      root = mkdtempSync(path.join(os.tmpdir(), 'attendo-trace-'));
      for (const dir of [
        'apps/web/e2e',
        'node_modules/x',
        'scripts/test/fixtures',
        'tools/semgrep',
      ])
        mkdirSync(path.join(root, dir), { recursive: true });
      for (const file of [
        'apps/web/e2e/api.spec.ts',
        'apps/web/e2e/routes.ts',
        'node_modules/x/a.test.js',
        'scripts/test/fixtures/fake.test.mjs',
        'scripts/test/real.test.mjs',
        'tools/semgrep/bad.test.ts',
        'b.test.sql',
      ])
        writeFileSync(path.join(root, file), '');
    });
    after(() => rmSync(root, { recursive: true, force: true }));

    test('0.3 finds test and spec files, not dependencies, fixtures or Semgrep cases', () => {
      assert.deepEqual(findTestFiles(root).sort(), [
        'apps/web/e2e/api.spec.ts',
        'b.test.sql',
        'scripts/test/real.test.mjs',
      ]);
    });
  });
});
