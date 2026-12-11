// Proves the keep-alive script (OPS-N-007, Stage 0 TG16).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkApp, pingProject, readProjects, run } from '../keep-alive.mjs';

const URL_A = 'https://abcdefghijklmnopqrst.supabase.co';
const URL_B = 'https://zyxwvutsrqponmlkjihg.supabase.co';
const ENV = {
  SUPABASE_STAGING_URL: URL_A,
  SUPABASE_STAGING_PUBLISHABLE_KEY: 'k1',
  SUPABASE_PRODUCTION_URL: URL_B,
  SUPABASE_PRODUCTION_PUBLISHABLE_KEY: 'k2',
  APP_URL: 'https://app.example',
};
const project = { name: 'STAGING', url: URL_A, key: 'sb_publishable_test' };

/**
 * A fake fetch that answers by path and records the calls.
 * @param {Record<string, { status: number, body?: unknown }>} answers
 */
function fakeFetch(answers) {
  /** @type {{ url: string, init?: RequestInit }[]} */
  const calls = [];
  /** @type {(input: string, init?: RequestInit) => Promise<Response>} */
  const fetchImpl = async (input, init) => {
    calls.push({ url: input, init });
    const path = new URL(input).pathname;
    const answer = answers[path] ?? { status: 599 };
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
      status: answer.status,
    });
  };
  return { fetchImpl, calls };
}

describe('OPS-N-007 keep-alive', () => {
  test('OPS-N-007 reads both projects and refuses a missing or malformed value', () => {
    const ok = readProjects({
      SUPABASE_STAGING_URL: `${URL_A}/`,
      SUPABASE_STAGING_PUBLISHABLE_KEY: 'k1',
      SUPABASE_PRODUCTION_URL: 'https://zyxwvutsrqponmlkjihg.supabase.co',
      SUPABASE_PRODUCTION_PUBLISHABLE_KEY: 'k2',
    });
    assert.deepEqual(ok.problems, []);
    assert.deepEqual(
      ok.projects.map((p) => [p.name, p.url]),
      [
        ['STAGING', URL_A],
        ['PRODUCTION', 'https://zyxwvutsrqponmlkjihg.supabase.co'],
      ],
    );
    const bad = readProjects({
      SUPABASE_STAGING_URL: 'https://evil.example.com',
      SUPABASE_STAGING_PUBLISHABLE_KEY: 'k1',
    });
    assert.equal(bad.projects.length, 0);
    assert.equal(bad.problems.length, 3);
  });

  test('OPS-N-007 calls health() with the public key and stops there when it answers ok', async () => {
    const { fetchImpl, calls } = fakeFetch({ '/rest/v1/rpc/health': { status: 200, body: 'ok' } });
    assert.equal(await pingProject(project, fetchImpl), 'health');
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.init?.method, 'POST');
    assert.equal(new Headers(calls[0]?.init?.headers).get('apikey'), 'sb_publishable_test');
  });

  test('OPS-N-007 lists Storage buckets when health() is missing (no migrations yet)', async () => {
    const { fetchImpl, calls } = fakeFetch({
      '/rest/v1/rpc/health': { status: 404, body: { code: 'PGRST202' } },
      '/storage/v1/bucket': { status: 200, body: [] },
    });
    assert.equal(await pingProject(project, fetchImpl), 'storage');
    assert.deepEqual(
      calls.map((c) => new URL(c.url).pathname),
      ['/rest/v1/rpc/health', '/storage/v1/bucket'],
    );
  });

  test('OPS-N-007 fails on a paused or broken project, a wrong answer or a Storage error', async () => {
    await assert.rejects(
      pingProject(project, fakeFetch({ '/rest/v1/rpc/health': { status: 540 } }).fetchImpl),
      /HTTP 540/,
    );
    await assert.rejects(
      pingProject(
        project,
        fakeFetch({ '/rest/v1/rpc/health': { status: 200, body: 'down' } }).fetchImpl,
      ),
      /answered "down"/,
    );
    await assert.rejects(
      pingProject(
        project,
        fakeFetch({
          '/rest/v1/rpc/health': { status: 404 },
          '/storage/v1/bucket': { status: 401, body: { error: 'x' } },
        }).fetchImpl,
      ),
      /Storage answered HTTP 401/,
    );
  });

  test('OPS-N-007 the app must report db ok once production has health(), not before', async () => {
    const down = fakeFetch({
      '/api/health': { status: 503, body: { status: 'degraded', db: 'down' } },
    });
    assert.match(
      await checkApp('https://app.example/', false, down.fetchImpl),
      /HTTP 503, db down \(not required/,
    );
    await assert.rejects(checkApp('https://app.example', true, down.fetchImpl), /must reach it/);
    const up = fakeFetch({ '/api/health': { status: 200, body: { status: 'ok', db: 'ok' } } });
    assert.equal(
      await checkApp('https://app.example', true, up.fetchImpl),
      'app /api/health: HTTP 200, db ok',
    );
  });

  /**
   * A fake fetch that answers by full address (host and path), for a whole run.
   * @param {Record<string, { status: number, body?: unknown }>} answers
   */
  function fakeHosts(answers) {
    /** @type {(input: string) => Promise<Response>} */
    return async (input) => {
      const answer = answers[input] ?? { status: 599 };
      const body = answer.body === undefined ? null : JSON.stringify(answer.body);
      return new Response(body, { status: answer.status });
    };
  }
  const HEALTH = '/rest/v1/rpc/health';
  const STORAGE = '/storage/v1/bucket';
  const APP = 'https://app.example/api/health';

  test('OPS-N-007 a run before any migrations passes, and only logs the app', async () => {
    const result = await run(
      ENV,
      fakeHosts({
        [`${URL_A}${HEALTH}`]: { status: 404 },
        [`${URL_A}${STORAGE}`]: { status: 200, body: [] },
        [`${URL_B}${HEALTH}`]: { status: 404 },
        [`${URL_B}${STORAGE}`]: { status: 200, body: [] },
        [APP]: { status: 503, body: { status: 'degraded', db: 'down' } },
      }),
    );
    assert.deepEqual(result.failures, []);
    assert.deepEqual(result.lines, [
      'staging: database queried (storage).',
      'production: database queried (storage).',
      'app /api/health: HTTP 503, db down (not required until production has its migrations)',
    ]);
  });

  test('OPS-N-007 a run fails when production has health() but the app reports db down', async () => {
    const result = await run(
      ENV,
      fakeHosts({
        [`${URL_A}${HEALTH}`]: { status: 200, body: 'ok' },
        [`${URL_B}${HEALTH}`]: { status: 200, body: 'ok' },
        [APP]: { status: 503, body: { status: 'degraded', db: 'down' } },
      }),
    );
    assert.equal(result.failures.length, 1);
    assert.match(result.failures[0] ?? '', /production has health\(\), so the app must reach it/);
  });

  test('OPS-N-007 a paused production fails the run, still checks staging, and leaves the app optional', async () => {
    const result = await run(
      ENV,
      fakeHosts({
        [`${URL_A}${HEALTH}`]: { status: 200, body: 'ok' },
        [`${URL_B}${HEALTH}`]: { status: 540 },
        [APP]: { status: 503, body: { status: 'degraded', db: 'down' } },
      }),
    );
    assert.deepEqual(result.failures, ['PRODUCTION: health() answered HTTP 540']);
    assert.equal(result.lines[0], 'staging: database queried (health).');
    assert.match(result.lines[1] ?? '', /not required/);
  });

  test('OPS-N-007 a run with a missing variable reports it and calls nothing', async () => {
    let called = false;
    const result = await run({ ...ENV, SUPABASE_PRODUCTION_PUBLISHABLE_KEY: ' ' }, async () => {
      called = true;
      return new Response(null, { status: 200 });
    });
    assert.deepEqual(result.failures, [
      'Set SUPABASE_PRODUCTION_PUBLISHABLE_KEY (the public key).',
    ]);
    assert.equal(called, false);
  });
});
