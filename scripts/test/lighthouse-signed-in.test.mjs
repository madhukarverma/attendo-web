// Proves the parts of the signed-in Lighthouse run (PERF-N-002, spec 14.1) that need no browser:
// the session's cookies, a storage state that can't be read, the check that each run measured its
// page, and how much slower than the machine the phone is.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { badRuns, readJson, sessionCookies, slowdown } from '../lighthouse-signed-in.mjs';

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
    assert.deepEqual(badRuns([good], 4), []);
  });

  test('PERF-N-002 a lost session that landed on /sign-in is reported', () => {
    const signIn = 'http://localhost:3100/sign-in?next=%2Fapp';
    assert.deepEqual(badRuns([good, { ...good, finalDisplayedUrl: signIn }], 4), [
      `${app} ended on ${signIn}`,
    ]);
  });

  test('PERF-N-002 a run without a Performance score is reported', () => {
    const unscored = { ...good, categories: { performance: { score: null } } };
    assert.deepEqual(badRuns([good, unscored], 4), [`${app} has no Performance score`]);
  });

  test('PERF-N-001 a machine that was busy only while its speed was taken is reported', () => {
    const run = { ...good, environment: { benchmarkIndex: 3400 } };
    assert.deepEqual(badRuns([run], 3.1), []);
    assert.deepEqual(badRuns([run], 3), [
      'The machine was busy while its speed was taken: run this again.',
    ]);
  });
});

describe('slowdown', () => {
  /** @param {number[]} speeds */
  const runs = (...speeds) => speeds.map((benchmarkIndex) => ({ environment: { benchmarkIndex } }));

  test('PERF-N-001 is the same phone on a slower machine', () => {
    assert.equal(slowdown(runs(3400)), 4);
    assert.equal(slowdown(runs(2900)), 3.2);
    assert.equal(slowdown(runs(2450)), 2.4);
  });

  test('PERF-N-001 is never more than what Lighthouse takes itself', () => {
    assert.equal(slowdown(runs(4300)), 4);
    assert.equal(slowdown([]), 4);
  });

  test('PERF-N-001 is never less than half of that, on a machine slower than any seen', () => {
    assert.equal(slowdown(runs(2150)), 2);
    assert.equal(slowdown(runs(900)), 2);
  });

  test('PERF-N-001 goes by the middle run, so one that stalled says nothing', () => {
    assert.equal(slowdown(runs(1200, 2450, 2460, 2440, 9000)), 2.4);
    assert.equal(slowdown([...runs(2450), {}, { environment: {} }]), 2.4);
    // Of two in the middle the faster: the nightly has six runs to go by.
    assert.equal(slowdown(runs(2450, 2450, 2450, 2900, 2900, 2900)), 3.2);
  });
});
