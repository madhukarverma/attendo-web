// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authCopy } from '../../../test/auth-ui';
import { SignInForm } from './sign-in-form';

const actions = vi.hoisted(() => ({ signInAction: vi.fn() }));
vi.mock('../server/actions', () => actions);
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const supabase = vi.hoisted(() => ({ signInWithOAuth: vi.fn() }));
vi.mock('../../../lib/supabase/browser', () => ({
  createSupabaseBrowserClient: () => ({ auth: { signInWithOAuth: supabase.signInWithOAuth } }),
}));

const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

const copy = {
  copy: (await authCopy()).fields,
  submitLabel: 'Sign in',
  googleHint: 'Made your account with Google?',
};

async function fill(email: string, password: string) {
  const user = userEvent.setup();
  await user.clear(screen.getByLabelText('Email'));
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
}

beforeEach(() => {
  actions.signInAction.mockReset();
  supabase.signInWithOAuth.mockReset();
  sentry.reportError.mockReset();
  sessionStorage.clear();
});
afterEach(cleanup);

describe('AUTH-F-001 sign-in form', () => {
  it('AUTH-F-008 starts with the address a sign-up used in this tab, until the student types', async () => {
    sessionStorage.setItem('attendo.verifyEmail', 'asha@example.com');
    render(<SignInForm {...copy} />);
    const email = screen.getByLabelText<HTMLInputElement>('Email');
    expect(email.value).toBe('asha@example.com');
    await userEvent.setup().clear(email);
    expect(email.value).toBe('');
  });

  it('AUTH-F-009 sends the email, the password and the safe next path to the server action', async () => {
    actions.signInAction.mockResolvedValue({ ok: true });
    render(<SignInForm {...copy} next="/app/stats" />);
    await fill('Student@NITT.edu', 'a long password');
    expect(actions.signInAction).toHaveBeenCalledWith({
      email: 'Student@NITT.edu',
      password: 'a long password',
      next: '/app/stats',
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('AUTH-F-008 a wrong email or password shows AUTH-101 with its help link, naming neither', async () => {
    actions.signInAction.mockResolvedValue({ ok: false, code: 'AUTH-101', fields: ['email'] });
    render(<SignInForm {...copy} />);
    await fill('a@b.co', 'wrong password');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Email or password is wrong. (AUTH-101)');
    // For an account made with Google. It says so to everyone, so it says nothing of this one.
    expect(alert.textContent).toContain('Made your account with Google?');
    expect(screen.getByRole('link', { name: 'Report this problem' }).getAttribute('href')).toBe(
      '/help/errors/AUTH-101',
    );
  });

  it('AUTH-F-008 a malformed form gets the same AUTH-101 in the browser, without a server call', async () => {
    render(<SignInForm {...copy} />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Password'), 'x');
    // The email field is empty: the browser's own check is skipped to reach the schema.
    screen.getByRole('button', { name: 'Sign in' }).closest('form')?.setAttribute('novalidate', '');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-101)');
    expect(actions.signInAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-008 a suspension shows its end date (AUTH-109)', async () => {
    actions.signInAction.mockResolvedValue({
      ok: false,
      code: 'AUTH-109',
      until: '15 Jan 2027',
    });
    render(<SignInForm {...copy} />);
    await fill('a@b.co', 'a long password');
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Your account is suspended until 15 Jan 2027. (AUTH-109)',
    );
  });

  it('AUTH-F-008 a code from /auth/callback shows until the next try', async () => {
    actions.signInAction.mockResolvedValue({ ok: true });
    render(<SignInForm {...copy} initialError="AUTH-106" />);
    expect(screen.getByRole('alert').textContent).toContain('Google sign-in was cancelled.');
    await fill('a@b.co', 'a long password');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('SYS-900 a call that throws shows the generic message and is reported with its code', async () => {
    const error = new Error('network');
    actions.signInAction.mockRejectedValue(error);
    render(<SignInForm {...copy} />);
    await fill('a@b.co', 'a long password');
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledWith(error, 'SYS-900');
    });
  });

  it('AUTH-F-009 a redirect from the action is left to Next.js: nothing is shown', async () => {
    actions.signInAction.mockRejectedValue(
      Object.assign(new Error('NEXT_REDIRECT'), { digest: 'NEXT_REDIRECT;replace;/app;307;' }),
    );
    sessionStorage.setItem('attendo.verifyEmail', 'a@b.co');
    render(<SignInForm {...copy} />);
    await fill('a@b.co', 'a long password');
    expect(actions.signInAction).toHaveBeenCalledWith({
      email: 'a@b.co',
      password: 'a long password',
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(sentry.reportError).not.toHaveBeenCalled();
    // The address kept for "Resend email" is forgotten once the student is in.
    expect(sessionStorage.getItem('attendo.verifyEmail')).toBeNull();
  });

  it('AUTH-F-009 Google sign-in starts in the browser and returns to /auth/callback', async () => {
    supabase.signInWithOAuth.mockResolvedValue({ error: null });
    render(<SignInForm {...copy} next="/app" />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect(supabase.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'http://localhost:3000/auth/callback?flow=google&next=%2Fapp' },
    });
  });

  it('AUTH-F-008 Google refusing to start shows AUTH-107', async () => {
    supabase.signInWithOAuth.mockResolvedValue({ error: { message: 'provider is not enabled' } });
    render(<SignInForm {...copy} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-107)');
  });
});
