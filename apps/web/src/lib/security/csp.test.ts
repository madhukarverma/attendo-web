import { describe, expect, it } from 'vitest';
import { buildCsp, createNonce } from './csp';

const supabaseUrl = 'https://abcdefghijklmnop.supabase.co';

function directives(policy: string): Map<string, string[]> {
  return new Map(
    policy.split('; ').map((part) => {
      const [name = '', ...sources] = part.split(' ');
      return [name, sources];
    }),
  );
}

describe('SEC-S-028 content security policy (ADR-0023)', () => {
  it('SEC-S-028 dynamic pages: a nonce with strict-dynamic and no unsafe-inline scripts', () => {
    const policy = directives(buildCsp({ nonce: 'abc123', supabaseUrl }));
    expect(policy.get('script-src')).toEqual(
      expect.arrayContaining(["'self'", "'nonce-abc123'", "'strict-dynamic'"]),
    );
    expect(policy.get('script-src')).not.toContain("'unsafe-inline'");
    expect(policy.get('script-src')).not.toContain("'unsafe-eval'");
  });

  it('SEC-S-028 static pages: self and inline scripts, no nonce', () => {
    const script = directives(buildCsp({ supabaseUrl })).get('script-src') ?? [];
    expect(script).toEqual(expect.arrayContaining(["'self'", "'unsafe-inline'"]));
    expect(script.some((source) => source.startsWith("'nonce-"))).toBe(false);
    expect(script).not.toContain("'strict-dynamic'");
  });

  it('SEC-S-028 both policies deny framing, plugins and foreign base or form targets', () => {
    for (const policy of [buildCsp({ supabaseUrl }), buildCsp({ nonce: 'n', supabaseUrl })]) {
      const parsed = directives(policy);
      expect(parsed.get('default-src')).toEqual(["'self'"]);
      expect(parsed.get('frame-ancestors')).toEqual(["'none'"]);
      expect(parsed.get('object-src')).toEqual(["'none'"]);
      expect(parsed.get('base-uri')).toEqual(["'self'"]);
      expect(parsed.get('form-action')).toEqual(["'self'"]);
    }
  });

  it('SEC-S-028 allows Supabase, Sentry, Vercel Analytics and Turnstile, and nothing broader', () => {
    const sentryDsn = 'https://publickey@o123.ingest.us.sentry.io/456';
    const parsed = directives(buildCsp({ supabaseUrl, sentryDsn }));
    expect(parsed.get('connect-src')).toEqual([
      "'self'",
      'https://abcdefghijklmnop.supabase.co',
      'wss://abcdefghijklmnop.supabase.co',
      'https://o123.ingest.us.sentry.io',
      'https://challenges.cloudflare.com',
      'https://va.vercel-scripts.com',
    ]);
    expect(parsed.get('frame-src')).toEqual(['https://challenges.cloudflare.com']);
    const everySource = [...parsed.values()].flat();
    expect(everySource).not.toContain('*');
    expect(everySource).not.toContain('https:');
    expect(everySource).not.toContain('http:');
  });

  it('OPS-N-001 the Sentry host comes from the DSN, without its key; no DSN, no host', () => {
    const withDsn = buildCsp({
      supabaseUrl,
      sentryDsn: 'https://publickey@o9.ingest.de.sentry.io/1',
    });
    expect(directives(withDsn).get('connect-src')).toContain('https://o9.ingest.de.sentry.io');
    expect(withDsn).not.toContain('publickey');
    expect(buildCsp({ supabaseUrl })).not.toContain('sentry');
  });

  it('SEC-S-028 a local Supabase gets ws, not wss', () => {
    const parsed = directives(buildCsp({ supabaseUrl: 'http://127.0.0.1:54321' }));
    expect(parsed.get('connect-src')).toEqual(
      expect.arrayContaining(['http://127.0.0.1:54321', 'ws://127.0.0.1:54321']),
    );
  });

  it('SEC-S-026 eval is allowed only for next dev', () => {
    expect(buildCsp({ supabaseUrl, dev: true })).toContain("'unsafe-eval'");
    expect(buildCsp({ supabaseUrl })).not.toContain("'unsafe-eval'");
  });

  it('SEC-S-028 every nonce is new and carries 128 random bits', () => {
    const nonces = new Set(Array.from({ length: 200 }, () => createNonce()));
    expect(nonces.size).toBe(200);
    for (const nonce of nonces) expect(atob(nonce)).toHaveLength(16);
  });
});
