// Proves the security header check (SEC-S-028, Stage 0 decision D6, SEC-S-017).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  checkCors,
  checkHeaders,
  CORS_PROBES,
  fetcherFor,
  parseCsp,
  PAGES,
} from '../check-headers.mjs';

const staticCsp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "connect-src 'self' https://abc.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');
const nonceCsp = staticCsp.replace(
  "'self' 'unsafe-inline'",
  "'self' 'nonce-QUJDREVGR0hJSktMTU5PUA==' 'strict-dynamic'",
);

/** @param {Record<string, string | null>} [changes] */
function headers(csp = staticCsp, changes = {}) {
  /** @type {Record<string, string | null>} */
  const all = {
    'strict-transport-security': 'max-age=63072000; includeSubDomains; preload',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'strict-origin-when-cross-origin',
    'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    'cross-origin-opener-policy': 'same-origin',
    'x-frame-options': 'DENY',
    'content-security-policy': csp,
    ...changes,
  };
  return new Headers(
    /** @type {[string, string][]} */ (Object.entries(all).filter(([, v]) => v !== null)),
  );
}

describe('SEC-S-028 security header check', () => {
  test('SEC-S-028 checks the home page (static policy) and sign-in (nonce policy)', () => {
    assert.deepEqual(PAGES, [
      { path: '/', nonce: false },
      { path: '/sign-in', nonce: true },
    ]);
  });

  test('SEC-S-028 the headers next.config.ts and the proxy send pass on both kinds of page', () => {
    assert.deepEqual(checkHeaders(headers(), { nonce: false }), []);
    assert.deepEqual(checkHeaders(headers(nonceCsp), { nonce: true }), []);
  });

  test('SEC-S-028 each missing or weak graded header is named', () => {
    const problems = checkHeaders(
      headers(staticCsp, {
        'strict-transport-security': 'max-age=300',
        'x-content-type-options': null,
        'referrer-policy': 'unsafe-url',
        'permissions-policy': 'camera=()',
        'cross-origin-opener-policy': null,
        'x-frame-options': 'SAMEORIGIN',
      }),
      { nonce: false },
    );
    assert.equal(problems.length, 6);
    assert.match(problems.join('\n'), /strict-transport-security needs/);
    assert.match(problems.join('\n'), /x-content-type-options is missing/);
  });

  test('SEC-S-017 a page that lets every origin read it fails', () => {
    const own = { 'access-control-allow-origin': 'https://attendo.example' };
    assert.deepEqual(checkHeaders(headers(staticCsp, own), { nonce: false }), []);
    for (const value of ['*', '*, https://attendo.example']) {
      const open = { 'access-control-allow-origin': value };
      assert.deepEqual(checkHeaders(headers(staticCsp, open), { nonce: false }), [
        `access-control-allow-origin allows every origin: ${value}`,
      ]);
    }
  });

  test('SEC-S-017 a file and the 404 page, under /api/ too, are checked for a wildcard', () => {
    assert.deepEqual(
      CORS_PROBES.map(({ path, status }) => `${path} ${String(status)}`),
      ['/favicon.ico 200', '/no-such-page 404', '/api/no-such-route 404'],
    );
    assert.deepEqual(checkCors(new Headers()), []);
    assert.deepEqual(
      checkCors(new Headers({ 'access-control-allow-origin': 'https://attendo.example' })),
      [],
    );
    assert.deepEqual(checkCors(new Headers({ 'access-control-allow-origin': '*' })), [
      'access-control-allow-origin allows every origin: *',
    ]);
  });

  test('SEC-S-028 a missing policy, a broad source or eval fails', () => {
    assert.deepEqual(
      checkHeaders(headers(staticCsp, { 'content-security-policy': null }), {
        nonce: false,
      }),
      ['content-security-policy is missing'],
    );
    const loose = staticCsp
      .replace("connect-src 'self'", "connect-src 'self' https:")
      .replace("'unsafe-inline'", "'unsafe-inline' 'unsafe-eval'")
      .replace("frame-ancestors 'none'", "frame-ancestors 'self'");
    assert.deepEqual(checkHeaders(headers(loose), { nonce: false }), [
      "CSP frame-ancestors must be 'none'",
      'CSP allows any host (https:)',
      "CSP script-src allows 'unsafe-eval'",
    ]);
  });

  test('ADR-0023 a nonce page needs a nonce and strict-dynamic, and no unsafe-inline', () => {
    assert.deepEqual(checkHeaders(headers(staticCsp), { nonce: true }), [
      'CSP script-src has no nonce',
      "CSP script-src lacks 'strict-dynamic'",
      "CSP script-src allows 'unsafe-inline' on a nonce page",
    ]);
  });

  test("SEC-S-019 the bypass goes to the deployment's own address alone", async (t) => {
    const sent = t.mock.method(globalThis, 'fetch', () => Promise.resolve(new Response('')));
    process.env.VERCEL_AUTOMATION_BYPASS_SECRET = 'made-up';
    t.after(() => {
      delete process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
    });
    const fetchPath = fetcherFor('https://preview.test');
    await fetchPath('/sw.js');
    const [url, init] = sent.mock.calls[0]?.arguments ?? [];
    assert.equal(String(url), 'https://preview.test/sw.js');
    assert.deepEqual(init?.headers, { 'x-vercel-protection-bypass': 'made-up' });
    for (const elsewhere of [
      'https://other.test/a.js',
      '//other.test/a.js',
      'http://preview.test/',
    ])
      await assert.rejects(fetchPath(elsewhere), /^Error: not on https:\/\/preview\.test$/);
    assert.equal(sent.mock.callCount(), 1);
  });

  test('SEC-S-028 the policy parser reads directives and sources', () => {
    const csp = parseCsp("default-src 'self'; script-src 'self' x.test ;");
    assert.deepEqual([...csp.keys()], ['default-src', 'script-src']);
    assert.deepEqual(csp.get('script-src'), ["'self'", 'x.test']);
  });
});
