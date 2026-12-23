// Proves the shared ESLint preset enforces spec 4.5, SEC-S-009, SEC-S-024's form rule and rule
// 0.4.11.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, before, describe, test } from 'node:test';
import { ESLint } from 'eslint';
import { defineAttendoConfig } from '../eslint.js';

const root = path.resolve(import.meta.dirname, 'fixtures', 'repo');
const nodeModules = path.join(root, 'node_modules');

// pnpm links each workspace dependency into node_modules (a junction on Windows). The fixture gets
// the same links at test time, so imports by package name resolve exactly as in the real
// workspace. @attendo/db is left unlinked on purpose: it stands for a package that isn't a
// dependency, so its import can't be resolved.
const workspaceLinks = {
  '@attendo/core': 'packages/core',
  '@attendo/ui': 'packages/ui',
  '@attendo/web': 'apps/web',
};

function removeLinks() {
  fs.rmSync(nodeModules, { recursive: true, force: true });
}

/** @type {Map<string, string[]>} fixture path (forward slashes) to the rule IDs it triggers */
const ruleIdsByFile = new Map();

before(async () => {
  removeLinks();
  for (const [name, target] of Object.entries(workspaceLinks)) {
    const link = path.join(nodeModules, name);
    fs.mkdirSync(path.dirname(link), { recursive: true });
    fs.symlinkSync(path.join(root, target), link, 'junction');
  }
  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: defineAttendoConfig({ tsconfigRootDir: root, boundariesRoot: root }),
  });
  for (const result of await eslint.lintFiles(['**/*.{ts,tsx}'])) {
    const file = path.relative(root, result.filePath).split(path.sep).join('/');
    ruleIdsByFile.set(
      file,
      result.messages.map((message) => message.ruleId ?? 'fatal'),
    );
  }
});

after(removeLinks);

/** @param {string} file */
function ruleIds(file) {
  const ids = ruleIdsByFile.get(file);
  assert.ok(ids, `fixture not linted: ${file}`);
  return ids;
}

/** @param {string} file @param {string} ruleId */
function count(file, ruleId) {
  return ruleIds(file).filter((id) => id === ruleId).length;
}

describe('4.5 module boundaries', () => {
  test('4.5 a feature may import another feature through its index.ts', () => {
    assert.equal(count('apps/web/src/features/home/via-index.ts', 'boundaries/dependencies'), 0);
  });

  test('4.5 a feature may not import another feature internal file', () => {
    assert.equal(count('apps/web/src/features/home/deep-import.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may import zod, date-fns and uuid (clarification a)', () => {
    assert.equal(count('packages/core/src/allowed.ts', 'boundaries/dependencies'), 0);
  });

  test('4.5 packages/core may not import any other library', () => {
    assert.equal(count('packages/core/src/other-library.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core tests may import vitest, its source may not', () => {
    assert.equal(count('packages/core/src/allowed.test.ts', 'boundaries/dependencies'), 0);
    assert.equal(count('packages/core/src/vitest-in-source.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may not import Node built-ins (no I/O)', () => {
    assert.equal(count('packages/core/src/io.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may not import from the app', () => {
    assert.equal(count('packages/core/src/from-app.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/ui may not import from features', () => {
    assert.equal(count('packages/ui/src/from-feature.ts', 'boundaries/dependencies'), 1);
  });
});

// The same rules for workspace imports by package name (@attendo/*), resolved through the links.
describe('4.5 module boundaries for @attendo/* imports by package name', () => {
  test('4.5 a feature may import packages by name', () => {
    assert.equal(count('apps/web/src/features/home/core-by-name.ts', 'boundaries/dependencies'), 0);
  });

  test('4.5 a feature may not import another feature internal file by package name', () => {
    const file = 'apps/web/src/features/home/deep-import-by-name.ts';
    assert.equal(count(file, 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may not import another workspace package by name', () => {
    assert.equal(count('packages/core/src/package-by-name.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may not import a package it does not depend on', () => {
    assert.equal(count('packages/core/src/unlinked-package.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/core may not import the app by package name', () => {
    assert.equal(count('packages/core/src/app-by-name.ts', 'boundaries/dependencies'), 1);
  });

  test('4.5 packages/ui may not import features by package name', () => {
    assert.equal(count('packages/ui/src/feature-by-name.ts', 'boundaries/dependencies'), 1);
  });
});

describe('SEC-S-009 and accessibility', () => {
  test('SEC-S-009 dangerouslySetInnerHTML is reported', () => {
    assert.equal(count('apps/web/src/features/home/markup.tsx', 'no-restricted-syntax'), 1);
  });

  test('SEC-S-024 a raw form is reported: every form is the shared Form', () => {
    assert.equal(count('apps/web/src/features/home/raw-form.tsx', 'no-restricted-syntax'), 1);
  });

  test('jsx-a11y runs on the pinned ESLint major (an image without alt is reported)', () => {
    assert.equal(count('apps/web/src/features/home/markup.tsx', 'jsx-a11y/alt-text'), 1);
  });
});

describe('0.4.11 no any, no unexplained suppressions', () => {
  const file = 'packages/core/src/suppressions.ts';

  test('0.4.11 explicit any is reported', () => {
    assert.equal(count(file, '@typescript-eslint/no-explicit-any'), 1);
  });

  test('0.4.11 a suppression needs a reason and an issue link', () => {
    // Only the @ts-ignore without a reason is reported; the @ts-expect-error with one passes.
    assert.equal(count(file, '@typescript-eslint/ban-ts-comment'), 1);
  });
});

test('no fixture fails to parse', () => {
  for (const [file, ids] of ruleIdsByFile) {
    assert.ok(!ids.includes('fatal'), `parse error in ${file}`);
  }
});
