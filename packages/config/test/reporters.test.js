// Proves the quiet-output defaults (Stage 0 TG3): quiet locally, GitHub reporters in CI.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

const saved = process.env.GITHUB_ACTIONS;
let run = 0;

/** @param {string | undefined} value */
async function load(value) {
  if (value === undefined) delete process.env.GITHUB_ACTIONS;
  else process.env.GITHUB_ACTIONS = value;
  run += 1;
  return /** @type {typeof import('../reporters.js')} */ (
    await import(`../reporters.js?run=${String(run)}`)
  );
}

afterEach(() => {
  if (saved === undefined) delete process.env.GITHUB_ACTIONS;
  else process.env.GITHUB_ACTIONS = saved;
});

test('15.9 local runs use the quiet dot and line reporters', async () => {
  const reporters = await load(undefined);
  assert.deepEqual(reporters.vitestReporters, ['dot']);
  assert.deepEqual(reporters.playwrightReporter, [['line']]);
});

test('15.9 CI keeps the GitHub reporters', async () => {
  const reporters = await load('true');
  assert.deepEqual(reporters.vitestReporters, ['default', 'github-actions']);
  assert.deepEqual(reporters.playwrightReporter, [['github'], ['list']]);
});
