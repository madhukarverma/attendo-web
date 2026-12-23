// Proves the parts of the signed-in Lighthouse run (PERF-N-002, spec 14.1) that need no browser:
// the session's cookies, a storage state that can't be read and the check that each run measured
// its page.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { badRuns, readJson, sessionCookies } from '../lighthouse-signed-in.mjs';

const COOKIE = {
  name: 'sb-127-auth-token',
  value: 'base64-session',
  domain: 'localhost',
  path: '/',
  expires: 1_800_000_000,
  httpOnly: false,
  secure: false,
  sameSite: /** @type {const} */ ('Lax'),
};

describe('sessionCookies', () => {
  test('PERF-N-002 returns the cookies of a storage state', () => {
    assert.deepEqual(sessionCookies({ cookies: [COOKIE] }), [COOKIE]);
  });

  test('PERF-N-002 refuses a storage state without a session', () => {
    assert.throws(() => sessionCookies({ cookies: [] }), /no cookies/u);
    assert.throws(() => sessionCookies({}), /no cookies/u);
  });
});

describe('readJson', () => {
  const folder = mkdtempSync(join(tmpdir(), 'lighthouse-signed-in-test-'));
  after(() => rmSync(folder, { recursive: true, force: true }));

  test('PERF-N-002 reads a storage state', () => {
    const file = join(folder, 'student.json');
    writeFileSync(file, JSON.stringify({ cookies: [COOKIE] }));
    assert.deepEqual(readJson(file), { cookies: [COOKIE] });
  });

  test('PERF-N-002 a storage state that is not JSON is named, never quoted', () => {
    const file = join(folder, 'cut-short.json');
    writeFileSync(file, `{"cookies":[{"value":"${COOKIE.value}"`);
    assert.throws(
      () => readJson(file),
      (error) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, `${file} is missing or not JSON.`);
        assert.ok(!error.message.includes(COOKIE.value));
        return true;
      },
    );
    assert.throws(() => readJson(join(folder, 'gone.json')), /gone\.json is missing or not JSON/u);
  });
});

describe('badRuns', () => {
  const app = 'http://localhost:3100/app';
  const good = {
    requestedUrl: app,
    finalDisplayedUrl: app,
    categories: { performance: { score: 0.98 } },
  };

  test('PERF-N-002 a run that measured /app is fine', () => {
    assert.deepEqual(badRuns([good]), []);
  });

  test('PERF-N-002 a lost session that landed on /sign-in is reported', () => {
    const signIn = 'http://localhost:3100/sign-in?next=%2Fapp';
    assert.deepEqual(badRuns([good, { ...good, finalDisplayedUrl: signIn }]), [
      `${app} ended on ${signIn}`,
    ]);
  });

  test('PERF-N-002 a run without a Performance score is reported', () => {
    const unscored = { ...good, categories: { performance: { score: null } } };
    assert.deepEqual(badRuns([good, unscored]), [`${app} has no Performance score`]);
  });
});
