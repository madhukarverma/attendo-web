import { describe, expect, it, vi } from 'vitest';
import { callbackTarget } from './callback';

function fakeAuth(error: { code: string; message: string } | null = null) {
  return {
    exchangeCodeForSession: vi.fn(() => Promise.resolve({ data: {}, error })),
    verifyOtp: vi.fn(() => Promise.resolve({ data: {}, error })),
  };
}

async function target(query: string, auth = fakeAuth()) {
  // The fake has only the two calls the callback makes.
  return callbackTarget(new URLSearchParams(query), auth as never);
}

describe('AUTH-F-009 /auth/callback', () => {
  it('AUTH-F-009 Google: exchanges the code, then goes to /app or the safe next path', async () => {
    const auth = fakeAuth();
    expect(await target('flow=google&code=abc', auth)).toBe('/app');
    expect(auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
    expect(await target('flow=google&code=abc&next=/app/stats')).toBe('/app/stats');
    expect(await target('flow=google&code=abc&next=//evil.example')).toBe('/app');
  });

  it('AUTH-106 a cancelled Google sign-in, AUTH-107 any other Google failure', async () => {
    expect(await target('flow=google&error=access_denied')).toBe('/sign-in?error=AUTH-106');
    expect(await target('flow=google&error=server_error')).toBe('/sign-in?error=AUTH-107');
    const failing = fakeAuth({ code: 'bad_code_verifier', message: 'fake' });
    expect(await target('flow=google&code=abc', failing)).toBe('/sign-in?error=AUTH-107');
  });

  it('AUTH-F-003 a verification link signs in and goes on to onboarding', async () => {
    const auth = fakeAuth();
    expect(await target('code=abc&next=/onboarding', auth)).toBe('/onboarding');
    // The email's own link has no `next`: the proxy sends a new student on from /app.
    expect(await target('token_hash=h1&type=signup', auth)).toBe('/app');
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: 'h1', type: 'signup' });
  });

  it('AUTH-F-004 a recovery link goes to /reset-password', async () => {
    expect(await target('token_hash=h1&type=recovery')).toBe('/reset-password');
    expect(await target('code=abc&next=/reset-password')).toBe('/reset-password');
  });

  it('SEC-S-014 an expired or used link gets AUTH-103', async () => {
    const used = fakeAuth({ code: 'otp_expired', message: 'fake' });
    expect(await target('token_hash=h1&type=recovery', used)).toBe('/sign-in?error=AUTH-103');
    expect(await target('code=abc', used)).toBe('/sign-in?error=AUTH-103');
    expect(await target('error=access_denied&error_code=otp_expired')).toBe(
      '/sign-in?error=AUTH-103',
    );
  });

  it('nothing to exchange, or an unknown link type, goes to sign-in', async () => {
    const auth = fakeAuth();
    expect(await target('', auth)).toBe('/sign-in');
    expect(await target('token_hash=h1&type=invite', auth)).toBe('/sign-in');
    expect(auth.verifyOtp).not.toHaveBeenCalled();
  });
});
