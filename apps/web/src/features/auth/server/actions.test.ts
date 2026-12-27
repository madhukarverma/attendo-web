import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeDeps } from '../../../test/auth-fakes';

// The actions only glue a request's dependencies to the tested functions and redirect on
// success, so the dependencies and Next.js's redirect are swapped for fakes here.
const state = vi.hoisted(() => {
  const shared: { deps: unknown; redirects: string[] } = { deps: undefined, redirects: [] };
  return shared;
});

vi.mock('./deps', () => ({ authDeps: () => Promise.resolve(state.deps) }));
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    state.redirects.push(to);
    throw new Error('NEXT_REDIRECT');
  },
}));

const actions = await import('./actions');

let fake: ReturnType<typeof fakeDeps>;

beforeEach(() => {
  fake = fakeDeps();
  state.deps = fake.deps;
  state.redirects = [];
});

const password = 'correct horse battery staple';

describe('AUTH-F-009 the auth server actions', () => {
  it('AUTH-F-009 redirect on success with a destination and return the result otherwise', async () => {
    await expect(actions.signInAction({ email: 'a@b.example', password })).rejects.toThrow(
      'NEXT_REDIRECT',
    );
    expect(state.redirects).toEqual(['/app']);

    await expect(
      actions.signUpAction({
        email: 'new@b.example',
        password,
        displayName: 'Asha',
        ageConfirmed: true,
        termsAccepted: true,
        turnstileToken: 'token',
      }),
    ).rejects.toThrow('NEXT_REDIRECT');

    expect(
      await actions.forgotPasswordAction({ email: 'a@b.example', turnstileToken: 't' }),
    ).toEqual({ ok: true });
    expect(await actions.resendVerificationAction({ email: 'a@b.example' })).toEqual({ ok: true });

    await expect(actions.resetPasswordAction({ password })).rejects.toThrow('NEXT_REDIRECT');
    await expect(
      actions.recordConsentAction({
        displayName: 'Asha',
        ageConfirmed: true,
        termsAccepted: true,
      }),
    ).rejects.toThrow('NEXT_REDIRECT');
    expect(state.redirects).toEqual(['/app', '/verify-email', '/app', '/onboarding']);
    // Sign-out answers without a redirect: the browser clears the device, then loads sign-in.
    expect(await actions.signOutAction()).toEqual({ ok: true });
    expect(await actions.signOutEverywhereAction()).toEqual({ ok: true });
    expect(state.redirects).toEqual(['/app', '/verify-email', '/app', '/onboarding']);
  });

  it('AUTH-F-009 a failure goes back to the form without a redirect', async () => {
    expect(await actions.signInAction({ email: 'not-an-email', password })).toMatchObject({
      ok: false,
      code: 'AUTH-101',
    });
    fake.supabase.auth.signOut.mockResolvedValueOnce({ error: { message: 'down' } });
    expect(await actions.signOutEverywhereAction()).toMatchObject({ ok: false, code: 'SYS-500' });
    expect(state.redirects).toEqual([]);
  });
});
