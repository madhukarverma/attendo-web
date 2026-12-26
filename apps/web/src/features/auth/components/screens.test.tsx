// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ForgotPasswordScreen } from './forgot-password-screen';
import { ResetPasswordScreen } from './reset-password-screen';
import { callbackError, googleName, single, turnstileSiteKey } from './screen-params';
import { SignInScreen } from './sign-in-screen';
import { SignUpScreen } from './sign-up-screen';
import { VerifyEmailScreen } from './verify-email-screen';
import { WelcomeScreen } from './welcome-screen';

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('../server/actions', () => ({}));
vi.mock('../../../lib/public-env', () => ({
  publicEnv: { NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA' },
}));
const user = vi.hoisted(() => ({ metadata: { full_name: 'Asha Rao' } }));
vi.mock('../../../lib/supabase/server', () => ({
  createSupabaseServerClient: () =>
    Promise.resolve({
      auth: {
        getUser: () => Promise.resolve({ data: { user: { user_metadata: user.metadata } } }),
      },
    }),
}));

afterEach(cleanup);

function heading() {
  return screen.getByRole('heading', { level: 1 }).textContent;
}

describe('AUTH-F-001 the auth screens', () => {
  it('AUTH-F-001 /sign-in: one h1, the form, Google, and links to reset and sign up', async () => {
    render(await SignInScreen({ next: '/app/stats', error: 'AUTH-107' }));
    expect(heading()).toBe('Sign in');
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('(AUTH-107)');
    expect(screen.getByRole('link', { name: 'Forgot your password?' }).getAttribute('href')).toBe(
      '/forgot-password',
    );
    expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe(
      '/sign-up',
    );
  });

  it('AUTH-F-002 /sign-up: the form with its consent and a link to sign in', async () => {
    render(await SignUpScreen());
    expect(heading()).toBe('Create your account');
    expect(screen.getByLabelText("I'm 18 or older")).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/sign-in');
  });

  it('AUTH-F-004 /forgot-password and /reset-password', async () => {
    render(await ForgotPasswordScreen());
    expect(heading()).toBe('Forgot your password?');
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toBeTruthy();
    cleanup();
    render(await ResetPasswordScreen({}));
    expect(heading()).toBe('Choose a new password');
    expect(screen.getByLabelText('New password')).toBeTruthy();
  });

  it('AUTH-F-003 /reset-password after a confirm link says that the email is confirmed', async () => {
    render(await ResetPasswordScreen({ confirmed: '1' }));
    expect(heading()).toBe('Choose your password');
    expect(document.body.textContent).toContain('Your email is confirmed.');
    expect(screen.getByLabelText('New password')).toBeTruthy();
  });

  it('AUTH-F-003 AUTH-F-008 /verify-email tells a new address from one that was waiting', async () => {
    render(await VerifyEmailScreen({}));
    expect(heading()).toBe('Check your email');
    expect(document.body.textContent).toContain("We've sent you a link.");
    expect(document.body.textContent).not.toContain('signed up before');
    expect(screen.getByRole('button', { name: 'Resend email' })).toBeTruthy();
    cleanup();
    render(await VerifyEmailScreen({ again: '1' }));
    expect(document.body.textContent).toContain(
      'This address signed up before, but was never confirmed. Open the newest link',
    );
  });

  it('AUTH-F-003 /verify-email has a way on for a confirmed address and a mistyped one', async () => {
    render(await VerifyEmailScreen({}));
    const confirmed = screen.getByRole('link', { name: 'Sign in' });
    expect(confirmed.getAttribute('href')).toBe('/sign-in');
    expect(confirmed.closest('p')?.textContent).toBe('Confirmed already? Sign in');
    expect(screen.getByRole('link', { name: 'Sign up again' }).getAttribute('href')).toBe(
      '/sign-up',
    );
  });

  it('AUTH-F-002 /welcome starts with the name from Google', async () => {
    render(await WelcomeScreen());
    expect(heading()).toBe('Before you start');
    expect(screen.getByLabelText<HTMLInputElement>('Your name').value).toBe('Asha Rao');
  });
});

describe('AUTH-F-008 what the screens read from the request', () => {
  it('AUTH-F-008 only the callback codes show; anything else in the address is ignored', () => {
    expect(callbackError('AUTH-106')).toBe('AUTH-106');
    expect(callbackError(['AUTH-103', 'AUTH-107'])).toBe('AUTH-103');
    expect(callbackError('AUTH-101')).toBeUndefined();
    expect(callbackError('<script>')).toBeUndefined();
    expect(callbackError(undefined)).toBeUndefined();
    expect(single(['a', 'b'])).toBe('a');
  });

  it('AUTH-F-002 the Google name is trimmed and cut to 60 characters', () => {
    expect(googleName({ full_name: '  Asha Rao  ' })).toBe('Asha Rao');
    expect(googleName({ name: 'Ravi' })).toBe('Ravi');
    expect(googleName({ full_name: 'é'.repeat(70) })).toHaveLength(60);
    expect(googleName({ full_name: 42 })).toBe('');
    expect(googleName(undefined)).toBe('');
  });

  it('AUTH-F-002 the Turnstile site key comes from the public environment', () => {
    expect(turnstileSiteKey()).toBe('1x00000000000000000000AA');
  });
});
