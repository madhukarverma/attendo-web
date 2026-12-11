// Proves the CLAUDE.md map check (rule 0.4.12).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { checkClaudeFile, checkRootLength, findClaudeFiles } from '../check-claude-map.mjs';

const header = '| Folder or file | What | Open it when |\n|---|---|---|\n';

describe('0.4.12 CLAUDE.md map check', () => {
  /** @type {string} */
  let root;
  before(() => {
    root = mkdtempSync(path.join(os.tmpdir(), 'attendo-map-'));
    for (const dir of ['docs/adr', 'packages/config/test', 'node_modules/x', 'wt/.git'])
      mkdirSync(path.join(root, dir), { recursive: true });
    for (const file of [
      'docs/adr/0021-pinned-versions.md',
      'package.json',
      'packages/config/eslint.js',
    ])
      writeFileSync(path.join(root, file), '');
    writeFileSync(path.join(root, 'node_modules/x/CLAUDE.md'), `${header}| \`missing/\` | | |\n`);
    writeFileSync(path.join(root, 'wt/CLAUDE.md'), `${header}| \`missing/\` | | |\n`);
  });
  after(() => rmSync(root, { recursive: true, force: true }));

  /** @param {string} rel @param {string} rows */
  const check = (rel, rows) => {
    const file = path.join(root, rel);
    writeFileSync(file, `# Map\n\n${header}${rows}`);
    return checkClaudeFile(file, rel);
  };

  test('0.4.12 a map whose paths all exist passes', () => {
    const rows = [
      '| `docs/adr/` | ADRs; `0021-pinned-versions.md` lists versions | Choosing a dependency |',
      '| `packages/config/` | ESLint in `eslint.js`; `test/` proves it | Lint settings |',
      '| Root configs | `package.json` scripts | Workspace |',
      '| `seed/*.csv`, `features/<name>/` | `pnpm test`, `@attendo/core`, https://x.dev | Globs and commands are skipped |',
    ];
    assert.deepEqual(check('CLAUDE.md', `${rows.join('\n')}\n`), []);
  });

  test('0.4.12 a missing folder or file in the first column fails with its line', () => {
    assert.deepEqual(check('CLAUDE.md', '| `apps/web/` | The app | Always |\n'), [
      'CLAUDE.md:5: `apps/web/` does not exist',
    ]);
  });

  test('0.4.12 a missing path in another column fails', () => {
    const problems = check('CLAUDE.md', '| `docs/adr/` | `0099-none.md` | Never |\n');
    assert.deepEqual(problems, ['CLAUDE.md:5: `0099-none.md` does not exist']);
  });

  test('0.4.12 a nested CLAUDE.md resolves paths from its own folder', () => {
    assert.deepEqual(check('packages/config/CLAUDE.md', '| `eslint.js` | Preset | Lint |\n'), []);
    assert.equal(check('docs/CLAUDE.md', '| `eslint.js` | Preset | Lint |\n').length, 1);
  });

  test('0.4.12 every CLAUDE.md is found, skipping node_modules and nested repositories', () => {
    const found = findClaudeFiles(root).map((f) =>
      path.relative(root, f).split(path.sep).join('/'),
    );
    assert.deepEqual(found.sort(), ['CLAUDE.md', 'docs/CLAUDE.md', 'packages/config/CLAUDE.md']);
  });

  test('15.9 the root CLAUDE.md stays under 100 lines', () => {
    const lines = (/** @type {number} */ n) =>
      Array.from({ length: n }, (_, i) => `line ${String(i)}`);
    assert.deepEqual(checkRootLength(`${lines(99).join('\n')}\n`), []);
    assert.deepEqual(checkRootLength(lines(100).join('\n')), [
      "CLAUDE.md: 100 lines; spec 15.9 keeps it under 100. Move detail to a folder's own CLAUDE.md",
    ]);
  });

  test('0.4.12 the script passes on this repository', () => {
    const script = path.resolve(import.meta.dirname, '..', 'check-claude-map.mjs');
    const result = spawnSync(process.execPath, [script], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
  });
});
