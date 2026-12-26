import { describe, expect, it } from 'vitest';
import { signUpMarkCookie } from './sign-up-mark';

describe('AUTH-F-003 the mark of a sign-up', () => {
  it('AUTH-F-003 only the callback gets the cookie, scripts never do, and it goes after a day', () => {
    expect(signUpMarkCookie('mark-1', true)).toEqual({
      name: 'attendo-sign-up',
      value: 'mark-1',
      path: '/auth/callback',
      httpOnly: true,
      // A link in a mail comes from another site: Strict would leave the cookie out.
      sameSite: 'lax',
      secure: true,
      maxAge: 86_400,
    });
    expect(signUpMarkCookie('mark-1', false).secure).toBe(false);
  });
});
