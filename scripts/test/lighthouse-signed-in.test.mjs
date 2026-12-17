// Proves the parts of the signed-in Lighthouse run (PERF-N-002, spec 14.1) that need no browser:
// the session's cookies, a storage state that can't be read, Chrome's debugging port and the
// check that each run stayed on its page.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, describe, test } from 'node:test';
import { devtoolsPort, readJson, sessionCookies, strayRuns } from '../lighthouse-signed-in.mjs';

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

describe('devtoolsPort', () => {
  test("PERF-N-002 reads the port from the first line of Chrome's file", () => {
    assert.equal(devtoolsPort('40123\n/devtools/browser/3f1c\n'), 40123);
  });

  test('PERF-N-002 a file Chrome is still writing has no port yet', () => {
    assert.equal(devtoolsPort(''), null);
    assert.equal(devtoolsPort('not-a-port\n'), null);
  });
});

describe('strayRuns', () => {
  const app = 'http://localhost:3100/app';

  test('PERF-N-002 a run that stayed on /app is fine', () => {
    assert.deepEqual(strayRuns([{ requestedUrl: app, finalDisplayedUrl: app }]), []);
  });

  test('PERF-N-002 a lost session that landed on /sign-in is reported', () => {
    const signIn = 'http://localhost:3100/sign-in?next=%2Fapp';
    assert.deepEqual(
      strayRuns([
        { requestedUrl: app, finalDisplayedUrl: app },
        { requestedUrl: app, finalDisplayedUrl: signIn },
      ]),
      [`${app} ended on ${signIn}`],
    );
  });
});
