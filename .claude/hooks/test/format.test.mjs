// Proves the PostToolUse format hook (Stage 0 TG3): silent when the file ends clean, and only the
// problems that remain otherwise.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { formatEditedFile } from '../format.mjs';

const hookFile = path.resolve(import.meta.dirname, '..', 'format.mjs');

describe('15.9 format hook', () => {
  /** @type {string} */
  let dir;
  before(() => {
    // Inside the repository, so the root Prettier and ESLint configs apply.
    dir = mkdtempSync(path.join(import.meta.dirname, 'tmp-'));
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  /** @param {string} name @param {string} content */
  const write = (name, content) => {
    const file = path.join(dir, name);
    writeFileSync(file, content);
    return file;
  };
  /** @param {string} file */
  const edit = (file) => formatEditedFile({ tool_input: { file_path: file } });

  test('15.9 formats a file silently when no lint problem is left', async () => {
    const file = write('clean.mjs', 'const a   =  {b:1}\nexport default a\n');
    assert.equal(await edit(file), null);
    assert.equal(readFileSync(file, 'utf8'), 'const a = { b: 1 };\nexport default a;\n');
  });

  test('15.9 applies eslint --fix silently', async () => {
    const file = write('fixable.mjs', 'var x = 1;\nexport default x;\n');
    assert.equal(await edit(file), null);
    assert.equal(readFileSync(file, 'utf8'), 'const x = 1;\nexport default x;\n');
  });

  test('15.9 reports only the problems that remain', async () => {
    const file = write('console.mjs', "console.log('x')\n");
    const report = await edit(file);
    assert.match(report ?? '', /1 problem\(s\)/);
    assert.match(report ?? '', /1:1 no-console:/);
    assert.equal(readFileSync(file, 'utf8'), "console.log('x');\n");
  });

  test('15.9 reports a file Prettier cannot parse', async () => {
    assert.match((await edit(write('broken.mjs', 'const = ;\n'))) ?? '', /prettier:/);
  });

  test('15.9 leaves files Prettier ignores alone', async () => {
    const file = write('notes.md', '# Notes\n\n*  hand   wrapped\n');
    assert.equal(await edit(file), null);
    assert.equal(readFileSync(file, 'utf8'), '# Notes\n\n*  hand   wrapped\n');
  });

  test('15.9 does nothing for a missing file or no path', async () => {
    assert.equal(await edit(path.join(dir, 'gone.mjs')), null);
    assert.equal(await formatEditedFile({}), null);
  });

  test('15.9 the hook process is silent on success and exits 2 with problems', () => {
    /** @param {string} file */
    const hook = (file) =>
      spawnSync(process.execPath, [hookFile], {
        input: JSON.stringify({ tool_name: 'Write', tool_input: { file_path: file } }),
        encoding: 'utf8',
      });
    const clean = hook(write('ok.mjs', 'export const ok = 1;\n'));
    assert.equal(clean.status, 0);
    assert.equal(clean.stderr + clean.stdout, '');
    const dirty = hook(write('dirty.mjs', 'eval("1");\n'));
    assert.equal(dirty.status, 2);
    assert.match(dirty.stderr, /no-eval/);
  });
});
