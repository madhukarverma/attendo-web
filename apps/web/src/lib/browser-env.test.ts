import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(dsn: string | undefined) {
  vi.resetModules();
  vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
  return (await import('./browser-env')).browserEnv;
}

describe('OPS-N-001 the browser Sentry values', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('OPS-N-001 keeps a well-formed DSN', async () => {
    const dsn = 'https://publickey@o1.ingest.us.sentry.io/2';
    expect((await load(dsn)).sentryDsn).toBe(dsn);
    expect((await load(` ${dsn}\n`)).sentryDsn).toBe(dsn);
  });

  it('OPS-N-001 treats a blank or malformed DSN as unset, so nothing is sent', async () => {
    for (const bad of [
      undefined,
      '',
      '  ',
      'later',
      'https://o1.ingest.sentry.io/2',
      'ftp://k@x/1',
    ])
      expect((await load(bad)).sentryDsn).toBeUndefined();
  });
});
