import { describe, expect, it } from 'vitest';
import { markIn, signUpMarkCookie } from './sign-up-mark';

describe('AUTH-F-003 the mark of a sign-up', () => {
  it('AUTH-F-003 PRV-P-010 the cookie holds the mark and a time, and goes after a day', () => {
    const askedAt = new Date('2026-09-15T03:30:04.000Z');
    const cookie = signUpMarkCookie('mark-1', askedAt, true);
    expect(cookie).toEqual({
      name: 'attendo-sign-up',
      value: 'mark-1.1789443004000',
      path: '/',
      httpOnly: true,
      // A link in a mail comes from another site: Strict would leave the cookie out.
      sameSite: 'lax',
      secure: true,
      maxAge: 86_400,
    });
    expect(signUpMarkCookie('mark-1', askedAt, false).secure).toBe(false);
    expect(markIn(cookie.value)).toBe('mark-1');
    expect(markIn(undefined)).toBeUndefined();
  });
});
