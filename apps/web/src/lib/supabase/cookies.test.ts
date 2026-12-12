import { describe, expect, it } from 'vitest';
import {
  AUTH_COOKIE_MAX_AGE,
  authCookieOptions,
  isLocalHost,
  parseCookies,
  serializeCookie,
  withSessionLifetime,
} from './cookies';

describe('AUTH-F-005 session cookies (decision D2)', () => {
  it('AUTH-F-005 last 30 days, SameSite Lax, Secure unless local', () => {
    expect(AUTH_COOKIE_MAX_AGE).toBe(2_592_000);
    expect(authCookieOptions(true)).toEqual({
      path: '/',
      sameSite: 'lax',
      secure: true,
      httpOnly: false,
      maxAge: 2_592_000,
    });
    expect(authCookieOptions(false).secure).toBe(false);
  });

  it('AUTH-F-005 only localhost, 127.0.0.1 and [::1] count as local', () => {
    for (const host of ['localhost', 'localhost:3000', '127.0.0.1:3100', '[::1]:3000']) {
      expect(isLocalHost(host)).toBe(true);
    }
    for (const host of [
      'attendo-web-lovat.vercel.app',
      'localhost.example.com',
      '127.0.0.2',
      'bad host',
      '',
      null,
      undefined,
    ]) {
      expect(isLocalHost(host)).toBe(false);
    }
  });
});

describe('AUTH-F-005 the 30-day lifetime survives @supabase/ssr', () => {
  it('AUTH-F-005 a cookie being set gets 30 days in place of 400; a removal stays a removal', () => {
    expect(withSessionLifetime({ path: '/', maxAge: 400 * 24 * 60 * 60 })).toEqual({
      path: '/',
      maxAge: AUTH_COOKIE_MAX_AGE,
    });
    expect(withSessionLifetime({ path: '/' }).maxAge).toBe(AUTH_COOKIE_MAX_AGE);
    expect(withSessionLifetime({ path: '/', maxAge: 0 })).toEqual({ path: '/', maxAge: 0 });
  });

  it('AUTH-F-005 the browser writes the cookie with every option', () => {
    expect(
      serializeCookie('sb-ref-auth-token', 'base64-eyJhIjoi w', {
        ...authCookieOptions(true),
        maxAge: AUTH_COOKIE_MAX_AGE,
      }),
    ).toBe('sb-ref-auth-token=base64-eyJhIjoi%20w; Max-Age=2592000; Path=/; SameSite=Lax; Secure');
    expect(
      serializeCookie('a', '', {
        maxAge: 0,
        expires: new Date('2026-12-12T00:00:00Z'),
        domain: 'attendo.example',
        sameSite: true,
        partitioned: true,
      }),
    ).toBe(
      'a=; Max-Age=0; Expires=Sat, 12 Dec 2026 00:00:00 GMT; Domain=attendo.example; Path=/; SameSite=Strict; Partitioned',
    );
    expect(serializeCookie('a', 'b', { sameSite: 'none', path: '/app' })).toBe(
      'a=b; Path=/app; SameSite=None',
    );
  });

  it('AUTH-F-005 the browser reads document.cookie as @supabase/ssr does', () => {
    expect(
      parseCookies(
        'sb-ref-auth-token=base64-abc; theme="dark"; bad=%E0%A4; name=a%20b; sb-ref-auth-token=late; flag',
      ),
    ).toEqual([
      { name: 'sb-ref-auth-token', value: 'base64-abc' },
      { name: 'theme', value: '"dark"' },
      { name: 'bad', value: '%E0%A4' },
      { name: 'name', value: 'a b' },
    ]);
    expect(parseCookies('')).toEqual([]);
  });
});
