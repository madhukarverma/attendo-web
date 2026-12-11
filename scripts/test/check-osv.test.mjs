// Proves the OSV-Scanner gate (SEC-S-029): high, critical and malicious findings fail CI.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, test } from 'node:test';
import { classify } from '../check-osv.mjs';

const fixtures = path.join(import.meta.dirname, 'fixtures');
const script = path.join(import.meta.dirname, '../check-osv.mjs');
/** @param {string} name */
const report = (name) => JSON.parse(readFileSync(path.join(fixtures, name), 'utf8'));
/** @param {string[]} args */
const run = (args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8' });

describe('SEC-S-029 OSV-Scanner gate', () => {
  test('SEC-S-029 medium and unscored findings are listed but do not block', () => {
    const { blocking, lower, unrated } = classify(report('osv-clean.json'));
    assert.deepEqual(blocking, []);
    assert.deepEqual(
      lower.map((f) => f.ids[0]),
      ['GHSA-0000-0000-0001'],
    );
    assert.deepEqual(
      unrated.map((f) => f.package),
      ['glob'],
    );
  });

  test('SEC-S-029 a score of 7.0 or more blocks, and so does a malicious package', () => {
    const { blocking, lower } = classify(report('osv-blocking.json'));
    assert.deepEqual(
      blocking.map((f) => `${f.package} ${f.ids[0] ?? ''}`),
      ['css-what GHSA-0000-0000-0003', 'left-pad-evil MAL-2026-0001', 'next GHSA-0000-0000-0004'],
    );
    assert.equal(lower.length, 1);
  });

  test('SEC-S-029 an empty report has nothing to block', () => {
    assert.deepEqual(classify({ results: [] }), { blocking: [], unrated: [], lower: [] });
    assert.deepEqual(classify({}), { blocking: [], unrated: [], lower: [] });
  });

  test('SEC-S-029 the script exits 0 on a clean report, 1 on a blocking one, 2 without one', () => {
    const clean = run([path.join(fixtures, 'osv-clean.json')]);
    assert.equal(clean.status, 0, clean.stderr);
    assert.match(clean.stdout, /no high or critical/);

    const blocking = run([path.join(fixtures, 'osv-blocking.json')]);
    assert.equal(blocking.status, 1);
    assert.match(blocking.stderr, /3 high, critical or malicious/);
    assert.match(blocking.stderr, /next@16\.0\.0 GHSA-0000-0000-0004 \(CVSS 9\.8\)/);

    assert.equal(run([]).status, 2);
  });
});
