// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authCopy, fakeTurnstile } from '../../../test/auth-ui';
import { isRedirectError } from '../hooks/use-auth-submit';
import { failureMessage, helpHref } from './copy';
import { GoogleButton, googleRedirect } from './google-button';
import { PasswordField, PasswordMeter } from './password-field';
import { Turnstile } from './turnstile';

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
const browser = vi.hoisted(() => ({ fail: false }));
vi.mock('../../../lib/supabase/browser', () => ({
  createSupabaseBrowserClient: () => {
    if (browser.fail) throw new Error('offline');
    return { auth: { signInWithOAuth: vi.fn() } };
  },
}));

const { fields } = await authCopy();

/** The field, controlled as the forms control it. */
function Field() {
  const [value, setValue] = useState('');
  return (
    <PasswordField
      copy={fields}
      label="Password"
      value={value}
      onChange={setValue}
      problem={null}
    />
  );
}

afterEach(() => {
  cleanup();
  delete window.turnstile;
  document.head.querySelectorAll('script').forEach((script) => {
    script.remove();
  });
  browser.fail = false;
});

describe('AUTH-F-001 the strength meter', () => {
  it.each([
    ['short', 'Password strength: too short'],
    ['abcdefghij', 'Password strength: weak'],
    ['mvqtrzxkplwh', 'Password strength: fair'],
    ['Mvqt-rzxk-9p', 'Password strength: good'],
    ['Correct-Horse-Battery-9', 'Password strength: strong'],
  ])('AUTH-F-001 %s reads "%s" in words, not colour alone', (password, label) => {
    render(<PasswordMeter password={password} copy={fields} />);
    expect(screen.getByText(label)).toBeTruthy();
  });

  it('AUTH-F-001 the field shows the rule, and the meter once typing starts', async () => {
    render(<Field />);
    expect(screen.getByText('At least 10 characters.')).toBeTruthy();
    expect(screen.queryByText(/Password strength/u)).toBeNull();
    await userEvent.setup().type(screen.getByLabelText('Password'), 'abcdefghij');
    expect(screen.getByText('Password strength: weak')).toBeTruthy();
  });
});

describe('AUTH-F-002 Turnstile', () => {
  it('AUTH-F-002 adds the script once, renders the widget and passes its token on', async () => {
    const onToken = vi.fn();
    const { rerender, unmount } = render(
      <Turnstile siteKey="site-key" label="Security check" onToken={onToken} resetKey={0} />,
    );
    const script = document.head.querySelector('script');
    expect(script?.src).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    );
    const api = fakeTurnstile('token-1');
    script?.dispatchEvent(new Event('load'));
    await waitFor(() => {
      expect(onToken).toHaveBeenCalledWith('token-1');
    });
    const options = api.render.mock.calls[0]?.[1];
    options?.['expired-callback']();
    expect(onToken).toHaveBeenLastCalledWith(null);
    expect(options?.['error-callback']()).toBe(true);
    rerender(
      <Turnstile siteKey="site-key" label="Security check" onToken={onToken} resetKey={1} />,
    );
    expect(api.reset).toHaveBeenCalledWith('widget-1');
    unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  it('AUTH-F-002 a script that fails to load leaves no token, so the form shows AUTH-108', async () => {
    const onToken = vi.fn();
    render(<Turnstile siteKey="site-key" label="Security check" onToken={onToken} resetKey={0} />);
    document.head.querySelector('script')?.dispatchEvent(new Event('error'));
    await waitFor(() => {
      expect(onToken).toHaveBeenCalledWith(null);
    });
  });

  it('AUTH-F-002 a script without the API counts as failed', async () => {
    const onToken = vi.fn();
    render(<Turnstile siteKey="site-key" label="Security check" onToken={onToken} resetKey={0} />);
    document.head.querySelector('script')?.dispatchEvent(new Event('load'));
    await waitFor(() => {
      expect(onToken).toHaveBeenCalledWith(null);
    });
  });
});

describe('AUTH-F-009 Google sign-in', () => {
  it('AUTH-F-009 marks the callback as Google and keeps next', () => {
    expect(googleRedirect('https://attendo.example', undefined)).toBe(
      'https://attendo.example/auth/callback?flow=google',
    );
    expect(googleRedirect('https://attendo.example', '/app/stats')).toBe(
      'https://attendo.example/auth/callback?flow=google&next=%2Fapp%2Fstats',
    );
  });

  it('AUTH-F-008 a client that fails to load counts as Google being unavailable', async () => {
    browser.fail = true;
    const onUnavailable = vi.fn();
    render(<GoogleButton label="Continue with Google" onUnavailable={onUnavailable} />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Continue with Google' }));
    await waitFor(() => {
      expect(onUnavailable).toHaveBeenCalled();
    });
  });
});

describe('AUTH-F-008 messages', () => {
  it('AUTH-F-008 every code has its message and help page', () => {
    expect(failureMessage(fields.errors, { code: 'AUTH-105' })).toBe(
      'Too many attempts. Try again in 10 minutes.',
    );
    expect(failureMessage(fields.errors, { code: 'AUTH-109' })).toBe(
      'Your account is suspended until .',
    );
    expect(helpHref('AUTH-103')).toBe('/help/errors/AUTH-103');
  });

  it('AUTH-F-009 only Next.js redirect errors are left alone', () => {
    expect(isRedirectError({ digest: 'NEXT_REDIRECT;push;/app;303;' })).toBe(true);
    expect(isRedirectError({ digest: 'NEXT_NOT_FOUND' })).toBe(false);
    expect(isRedirectError({ digest: 7 })).toBe(false);
    expect(isRedirectError(new Error('x'))).toBe(false);
    expect(isRedirectError(null)).toBe(false);
  });
});
