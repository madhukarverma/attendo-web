import { describe, expect, it } from 'vitest';
import { parsePublicEnv, parseServerEnv } from './env-schema';

const publicOk = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnop.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'x'.repeat(24),
};

describe('SEC-S-002 public environment', () => {
  it('SEC-S-002 accepts the two Supabase values and nothing else', () => {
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

  it('SEC-S-005 a cron secret shorter than 32 characters is refused', () => {
    expect(() => parseServerEnv({ CRON_SECRET: 'short' })).toThrow('CRON_SECRET');
    expect(parseServerEnv({ CRON_SECRET: 'x'.repeat(32) }).CRON_SECRET).toHaveLength(32);
  });

  it('SEC-S-002 checks the shape of values that are set', () => {
    expect(() => parseServerEnv({ UPSTASH_REDIS_REST_URL: 'http://example.upstash.io' })).toThrow(
      'UPSTASH_REDIS_REST_URL',
    );
    expect(() => parseServerEnv({ VAPID_SUBJECT: 'support@example.com' })).toThrow('VAPID_SUBJECT');
    expect(() => parseServerEnv({ OWNER_ALERT_EMAIL: 'not an email' })).toThrow(
      'OWNER_ALERT_EMAIL',
    );
    expect(parseServerEnv({ SMTP_PORT: '587' }).SMTP_PORT).toBe(587);
  });

  it('SEC-S-002 lists every problem at once', () => {
    expect(() => parseServerEnv({ CRON_SECRET: 'short', SMTP_PORT: 'abc' })).toThrow(
      /CRON_SECRET.*SMTP_PORT/,
    );
  });
});
