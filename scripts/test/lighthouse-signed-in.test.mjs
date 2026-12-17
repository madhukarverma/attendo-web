// Proves the parts of the signed-in Lighthouse run (PERF-N-002, spec 14.1) that need no browser:
// the session's cookies, Chrome's debugging port and the check that each run stayed on its page.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { devtoolsPort, sessionCookies, strayRuns } from '../lighthouse-signed-in.mjs';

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
