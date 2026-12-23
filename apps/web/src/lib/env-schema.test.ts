import { describe, expect, it } from 'vitest';
import { parsePublicEnv, parseServerEnv } from './env-schema';

const publicOk = {
  NEXT_PUBLIC_SUPABASE_URL: 'https://abcdefghijklmnop.supabase.co',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'x'.repeat(24),
  // Cloudflare's documented test site key, not a secret.
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA',
};

describe('SEC-S-002 public environment', () => {
  it('SEC-S-002 the Supabase values and the Turnstile site key are enough', () => {
    expect(parsePublicEnv(publicOk)).toMatchObject(publicOk);
  });

  it('SEC-S-002 accepts a local Supabase over http', () => {
    const env = { ...publicOk, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' };
    expect(parsePublicEnv(env).NEXT_PUBLIC_SUPABASE_URL).toBe('http://127.0.0.1:54321');
  });

  it('SEC-S-002 names a missing variable', () => {
    expect(() =>
      parsePublicEnv({ NEXT_PUBLIC_SUPABASE_URL: publicOk.NEXT_PUBLIC_SUPABASE_URL }),
    ).toThrow(
      /NEXT_PUBLIC_SUPABASE_ANON_KEY is missing.*NEXT_PUBLIC_TURNSTILE_SITE_KEY is missing/u,
    );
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

// Stage 1 TG7: the auth actions read these three.
const serverOk = {
  UPSTASH_REDIS_REST_URL: 'https://example.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'upstash-token-for-tests',
  TURNSTILE_SECRET_KEY: 'turnstile-secret-for-tests',
};

describe('SEC-S-002 server environment', () => {
  it('SEC-S-002 clarification h: required once code reads it (the rate limits and Turnstile)', () => {
    expect(parseServerEnv(serverOk)).toEqual(serverOk);
    expect(() => parseServerEnv({})).toThrow(
      /UPSTASH_REDIS_REST_URL is missing.*UPSTASH_REDIS_REST_TOKEN is missing.*TURNSTILE_SECRET_KEY is missing/u,
    );
  });

  it('SEC-S-002 the Upstash URL must be its https REST address, not the redis:// one', () => {
    const url = 'rediss://default:pw@example.upstash.io:6379';
    let message = '';
    try {
      parseServerEnv({ ...serverOk, UPSTASH_REDIS_REST_URL: url });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain('UPSTASH_REDIS_REST_URL');
    expect(message).not.toContain('pw@');
  });

  it("SEC-S-002 SEC-S-018 a deployed site refuses Cloudflare's published test secrets", () => {
    for (const kind of ['1x', '2x', '3x']) {
      const env = { ...serverOk, TURNSTILE_SECRET_KEY: `${kind}${'0'.repeat(31)}AA` };
      for (const VERCEL_ENV of ['preview', 'production']) {
        expect(() => parseServerEnv({ ...env, VERCEL_ENV })).toThrow(
          "TURNSTILE_SECRET_KEY is Cloudflare's published test secret",
        );
      }
      // The end-to-end tests' server and local development, where no real address is counted.
      expect(parseServerEnv(env)).toEqual(env);
      expect(parseServerEnv({ ...env, VERCEL_ENV: 'development' })).toMatchObject(env);
    }
    expect(parseServerEnv({ ...serverOk, VERCEL_ENV: 'production' })).toMatchObject(serverOk);
  });

  it('SEC-S-005 a cron secret shorter than 32 characters is never used', () => {
    const warnings: string[] = [];
    const env = parseServerEnv({ ...serverOk, CRON_SECRET: 'short' }, (message) =>
      warnings.push(message),
    );
    expect(env.CRON_SECRET).toBeUndefined();
    expect(warnings.join()).toContain('CRON_SECRET');
    expect(parseServerEnv({ ...serverOk, CRON_SECRET: 'x'.repeat(32) }).CRON_SECRET).toHaveLength(
      32,
    );
  });

  it('SEC-S-002 a malformed variable no code reads yet is dropped with a warning', () => {
    const warnings: string[] = [];
    const env = parseServerEnv(
      {
        ...serverOk,
        ICAL_TOKEN_PEPPER: 'too-short-pepper',
        VAPID_SUBJECT: 'support@example.com',
        OWNER_ALERT_EMAIL: 'not an email',
        SMTP_PORT: '587',
      },
      (message) => warnings.push(message),
    );
    expect(env).toEqual({ ...serverOk, SMTP_PORT: 587 });
    expect(warnings).toHaveLength(1);
    for (const name of ['ICAL_TOKEN_PEPPER', 'VAPID_SUBJECT', 'OWNER_ALERT_EMAIL']) {
      expect(warnings[0]).toContain(name);
    }
    expect(warnings[0]).not.toContain('too-short-pepper');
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
