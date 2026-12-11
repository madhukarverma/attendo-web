// Proves the keep-alive script (OPS-N-007, Stage 0 TG16).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { checkApp, pingProject, readProjects } from '../keep-alive.mjs';

const URL_A = 'https://abcdefghijklmnopqrst.supabase.co';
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
});
