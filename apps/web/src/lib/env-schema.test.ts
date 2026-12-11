import { describe, expect, it } from 'vitest';
import { parsePublicEnv, parseServerEnv } from './env-schema';

const publicOk = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnop.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'x'.repeat(24),
};

describe('SEC-S-002 public environment', () => {
  it('SEC-S-002 the two Supabase values are enough', () => {
    expect(parsePublicEnv(publicOk)).toMatchObject(publicOk);
  });

  it('SEC-S-002 accepts a local Supabase over http', () => {
    const env = { ...publicOk, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' };
    expect(parsePublicEnv(env).NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321');
  });

  it('SEC-S-002 names a missing variable', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: publicOk.NEXT_PUBLIC_SUPABASE_URL }),
    ).toThrow('NEXT_PUBLIC_SUPABASE_ANON_KEY is missing');
  });

  it('SEC-S-002 treats an empty value as missing', () => {
    expect(() => parsePublicEnv({ ...publicOk, NEXT_PUBLIC_SUPABASE_URL: '  ' })).toThrow(
      'NEXT_PUBLIC_SUPABASE_URL is missing',
    );
  });

  it('SEC-S-002 refuses plain http outside localhost', () => {
    const env = { ...publicOk, NEXT_PUBLIC_SUPABASE_URL: 'http://abcdefghijklmnop.supabase.co' };
    expect(() => parsePublicEnv(env)).toThrow('NEXT_PUBLIC_SUPABASE_URL');
  });

  it('SEC-S-002 never prints a value in the error', () => {
    const secretLooking = 'not-a-url-but-secret-looking-value';
    let message = '';
    try {
      parsePublicEnv({ ...publicOk, NEXT_PUBLIC_SUPABASE_URL: secretLooking });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain('NEXT_PUBLIC_SUPABASE_URL');
    expect(message).not.toContain(secretLooking);
  });

  it('SEC-S-002 optional public values stay unset when empty', () => {
    const env = parsePublicEnv({
      ...publicOk,
      NEXT_PUBLIC_SENTRY_DSN: '',
      NEXT_PUBLIC_SITE_URL: '',
    });
    expect(env.NEXT_PUBLIC_SENTRY_DSN).toBeUndefined();
    expect(env.NEXT_PUBLIC_SITE_URL).toBeUndefined();
  });
});

describe('SEC-S-002 server environment', () => {
  it('SEC-S-002 clarification h: nothing is required before the code that reads it exists', () => {
    expect(parseServerEnv({})).toEqual({});
  });

  it('SEC-S-005 a cron secret shorter than 32 characters is never used', () => {
    const warnings: string[] = [];
    const env = parseServerEnv({ CRON_SECRET: 'short' }, (message) => warnings.push(message));
    expect(env.CRON_SECRET).toBeUndefined();
    expect(warnings.join()).toContain('CRON_SECRET');
    expect(parseServerEnv({ CRON_SECRET: 'x'.repeat(32) }).CRON_SECRET).toHaveLength(32);
  });

  it('SEC-S-002 a malformed variable no code reads yet is dropped with a warning', () => {
    const warnings: string[] = [];
    const env = parseServerEnv(
      {
        UPSTASH_REDIS_REST_URL: 'rediss://default:pw@example.upstash.io:6379',
        VAPID_SUBJECT: 'support@example.com',
        OWNER_ALERT_EMAIL: 'not an email',
        SMTP_PORT: '587',
      },
      (message) => warnings.push(message),
    );
    expect(env).toEqual({ SMTP_PORT: 587 });
    expect(warnings).toHaveLength(1);
    for (const name of ['UPSTASH_REDIS_REST_URL', 'VAPID_SUBJECT', 'OWNER_ALERT_EMAIL']) {
      expect(warnings[0]).toContain(name);
    }
    expect(warnings[0]).not.toContain('pw@');
  });
});

describe('SEC-S-002 values pasted into Vercel', () => {
  it('SEC-S-002 a malformed optional public value never stops the build', () => {
    const warnings: string[] = [];
    const env = parsePublicEnv({ ...publicOk, NEXT_PUBLIC_SENTRY_DSN: 'later' }, (message) =>
      warnings.push(message),
    );
    expect(env.NEXT_PUBLIC_SENTRY_DSN).toBeUndefined();
    expect(warnings.join()).toContain('NEXT_PUBLIC_SENTRY_DSN');
  });

  it('SEC-S-002 trims pasted spaces and newlines', () => {
    const env = parsePublicEnv({
      ...publicOk,
      NEXT_PUBLIC_SUPABASE_URL: ' https://a.supabase.co\n',
    });
    expect(env.NEXT_PUBLIC_SUPABASE_URL).toBe('https://a.supabase.co');
  });

  it('SEC-S-002 a required value that is malformed still stops everything, listing each one', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: 'nope', NEXT_PUBLIC_SUPABASE_ANON_KEY: 'short' }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_URL.*NEXT_PUBLIC_SUPABASE_ANON_KEY/u);
  });
});
