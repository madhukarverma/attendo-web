import { fixedClock } from '@attendo/core';
import { describe, expect, it } from 'vitest';
import packageJson from '../../package.json';
import { appVersion, checkHealth } from './health';

const clock = fixedClock('2026-09-15T03:30:00Z');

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

  it('OPS-N-003 holds exactly four keys and no secret values', async () => {
    const secrets = ['k'.repeat(40), 'sb_secret_value_that_must_not_leak'];
    const { body } = await checkHealth({
      pingDb: () => Promise.resolve(true),
      clock,
      version: appVersion(),
    });
    expect(Object.keys(body).sort()).toEqual(['db', 'status', 'time', 'version']);
    const text = JSON.stringify(body);
    for (const secret of secrets) expect(text).not.toContain(secret);
  });

  it('OPS-N-003 the version is the release plus the short commit on Vercel', () => {
    expect(appVersion(undefined)).toBe(packageJson.version);
    expect(appVersion('68125c7aa1b2c3d4e5f60718293a4b5c6d7e8f90')).toBe(
      `${packageJson.version}+68125c7`,
    );
  });
});
