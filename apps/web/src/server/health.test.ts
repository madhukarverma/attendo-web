import { fixedClock } from '@attendo/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import packageJson from '../../package.json';
import { appVersion, checkHealth } from './health';

const clock = fixedClock('2026-09-15T03:30:00Z');

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('OPS-N-003 health', () => {
  it('OPS-N-003 answers status, version, db and time when the database is up', async () => {
    const result = await checkHealth({
      pingDb: () => Promise.resolve(true),
      clock,
      version: '0.1.0',
    });
    expect(result).toEqual({
      status: 200,
      body: { status: 'ok', version: '0.1.0', db: 'ok', time: '2026-09-15T03:30:00.000Z' },
    });
  });

  it('OPS-N-003 answers 503 with db "down" when the ping fails or throws', async () => {
    for (const pingDb of [
      () => Promise.resolve(false),
      () => Promise.reject(new Error('timeout')),
    ]) {
      const result = await checkHealth({ pingDb, clock, version: '0.1.0' });
      expect(result.status).toBe(503);
      expect(result.body).toMatchObject({ status: 'degraded', db: 'down' });
    }
  });

  it('OPS-N-003 the version is the release plus the short commit on Vercel', () => {
    expect(appVersion(undefined)).toBe(packageJson.version);
    expect(appVersion('68125c7aa1b2c3d4e5f60718293a4b5c6d7e8f90')).toBe(
      `${packageJson.version}+68125c7`,
    );
  });
});

// The route itself, with every secret of 20.1 set and the database (and Upstash) answering through
// a stubbed fetch: proves the body holds exactly the four keys and none of the values.
const secrets = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnop.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'anon-key-value-'.padEnd(40, 'a'),
  SUPABASE_SERVICE_ROLE_KEY: 'service-role-value-'.padEnd(40, 's'),
  CRON_SECRET: 'cron-secret-value-'.padEnd(48, 'c'),
  ICAL_TOKEN_PEPPER: 'ical-pepper-value-'.padEnd(48, 'p'),
  UPSTASH_REDIS_REST_URL: 'https://upstash-url-value.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'upstash-token-value',
  TURNSTILE_SECRET_KEY: 'turnstile-secret-value',
  SMTP_PASS: 'smtp-password-value',
  VERCEL_GIT_COMMIT_SHA: '68125c7aa1b2c3d4e5f60718293a4b5c6d7e8f90',
};

// Upstash answers its PING; `answer` stands in for the database.
async function callRoute(answer: () => Promise<Response>) {
  for (const [name, value] of Object.entries(secrets)) vi.stubEnv(name, value);
  const fetchStub = vi.fn<typeof fetch>((input) =>
    String(input instanceof Request ? input.url : input).startsWith(secrets.UPSTASH_REDIS_REST_URL)
      ? Promise.resolve(Response.json({ result: 'PONG' }))
      : answer(),
  );
  vi.stubGlobal('fetch', fetchStub);
  const { GET } = await import('../app/api/health/route');
  const response = await GET();
  return { response, text: await response.text(), fetchStub };
}

describe('OPS-N-003 /api/health route', () => {
  it('OPS-N-003 calls health() and answers 200 with no secret values', async () => {
    const { response, text, fetchStub } = await callRoute(() =>
      Promise.resolve(Response.json('ok')),
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const urls = fetchStub.mock.calls.map(([input]) =>
      input instanceof Request ? input.url : input instanceof URL ? input.href : input,
    );
    expect(urls).toContain('https://abcdefghijklmnop.supabase.co/rest/v1/rpc/health');
    // OPS-N-007: the same call pings Upstash, which keeps its free database in use.
    expect(urls.some((url) => url.startsWith(secrets.UPSTASH_REDIS_REST_URL))).toBe(true);
    const body = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['db', 'status', 'time', 'version']);
    expect(body).toMatchObject({
      status: 'ok',
      db: 'ok',
      version: `${packageJson.version}+68125c7`,
    });
    for (const [name, value] of Object.entries(secrets)) {
      if (name !== 'VERCEL_GIT_COMMIT_SHA') expect(text).not.toContain(value);
    }
  });

  it('OPS-N-003 answers 503 when health() errors or the network fails', async () => {
    for (const answer of [
      () => Promise.resolve(Response.json({ message: 'down' }, { status: 503 })),
      () => Promise.reject(new TypeError('fetch failed')),
    ]) {
      const { response, text } = await callRoute(answer);
      expect(response.status).toBe(503);
      expect(JSON.parse(text)).toMatchObject({ status: 'degraded', db: 'down' });
      vi.resetModules();
    }
  });
});
