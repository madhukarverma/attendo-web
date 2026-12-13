// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// /onboarding's server screen: a load that fails shows SYS-500 with "Try again" and is
// reported; a session that ended goes to sign-in.

vi.mock('next-intl/server', () => import('../../../test/intl'));
const nav = vi.hoisted(() => ({
  redirect: vi.fn(() => {
    throw new Error('NEXT_REDIRECT');
  }),
  useRouter: () => ({ refresh: vi.fn() }),
}));
vi.mock('next/navigation', () => nav);
vi.mock('../server/actions', () => ({}));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
const session = vi.hoisted(() => {
  const state: { sub: string | undefined } = { sub: 'user-1' };
  return state;
});
vi.mock('../../../lib/supabase/server', () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({
      auth: {
        getClaims: () =>
          Promise.resolve({ data: session.sub ? { claims: { sub: session.sub } } : null }),
      },
    }),
}));
const queries = vi.hoisted(() => ({ loadOnboarding: vi.fn() }));
vi.mock('../queries', () => queries);

const { OnboardingScreen } = await import('./onboarding-screen');

afterEach(cleanup);

describe('8.2 the onboarding screen', () => {
  it('SYS-500 a failed load is reported and offers to try again', async () => {
    const failure = new Error('db down');
    queries.loadOnboarding.mockRejectedValue(failure);
    render(await OnboardingScreen());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Set up Attendo');
    expect(screen.getByRole('alert').textContent).toContain('(SYS-500)');
    expect(screen.getByRole('link', { name: 'Try again' }).getAttribute('href')).toBe(
      '/onboarding',
    );
    expect(sentry.reportError).toHaveBeenCalledWith(failure, 'SYS-500');
  });

  it('4.3 a session that ended goes to sign-in', async () => {
    session.sub = undefined;
    await expect(OnboardingScreen()).rejects.toThrow('NEXT_REDIRECT');
    expect(nav.redirect).toHaveBeenCalledWith('/sign-in?next=%2Fonboarding');
    session.sub = 'user-1';
  });
});
