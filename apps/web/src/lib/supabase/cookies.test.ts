import { describe, expect, it } from 'vitest';
import { AUTH_COOKIE_MAX_AGE, authCookieOptions, isLocalHost } from './cookies';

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
