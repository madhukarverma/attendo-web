// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authCopy, fakeTurnstile } from '../../../test/auth-ui';
import { isRedirectError } from '../hooks/use-auth-submit';
import { createBotCheck } from '../hooks/use-bot-check';
import { failureMessage } from './copy';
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
      failure={null}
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

  it('A11Y-N-001 the strength line describes the input, after the rule', async () => {
    render(<Field />);
    const input = screen.getByLabelText('Password');
    await userEvent.setup().type(input, 'abcdefghij');
    const described = (input.getAttribute('aria-describedby') ?? '')
      .split(' ')
      .map((id) => document.getElementById(id)?.textContent);
    expect(described).toEqual(['At least 10 characters.', 'Password strength: weak']);
  });
});

describe('AUTH-F-002 Turnstile', () => {
  it('AUTH-F-002 adds the script once, renders the widget and passes its token on', async () => {
    const check = createBotCheck();
    const report = vi.spyOn(check, 'report');
    const { unmount } = render(
      <Turnstile siteKey="site-key" label="Security check" check={check} />,
    );
    const script = document.head.querySelector('script');
    expect(script?.src).toBe(
      'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
    );
    const api = fakeTurnstile('token-1');
    script?.dispatchEvent(new Event('load'));
    await waitFor(() => {
      expect(report).toHaveBeenCalledWith('token-1');
    });
    const options = api.render.mock.calls[0]?.[1];
    // A new check runs by itself.
    options?.['expired-callback']();
    expect(report).toHaveBeenLastCalledWith(undefined);
    expect(options?.['error-callback']()).toBe(true);
    expect(report).toHaveBeenLastCalledWith(null);
    check.renew();
    expect(api.reset).toHaveBeenCalledWith('widget-1');
    unmount();
    expect(api.remove).toHaveBeenCalledWith('widget-1');
  });

  it('SET-F-010 the widget follows a fixed theme, and a narrow form gets the compact size', async () => {
    const api = fakeTurnstile();
    document.documentElement.dataset.theme = 'dark';
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);
    try {
      const first = render(
        <Turnstile siteKey="site-key" label="Security check" check={createBotCheck()} />,
      );
      await waitFor(() => {
        expect(api.render).toHaveBeenCalledTimes(1);
      });
      expect(api.render.mock.calls[0]?.[1]).toMatchObject({ theme: 'dark', size: 'flexible' });
      first.unmount();
      delete document.documentElement.dataset.theme;
      width.mockReturnValue(288);
      render(<Turnstile siteKey="site-key" label="Security check" check={createBotCheck()} />);
      await waitFor(() => {
        expect(api.render).toHaveBeenCalledTimes(2);
      });
      expect(api.render.mock.calls[1]?.[1]).toMatchObject({ theme: 'auto', size: 'compact' });
    } finally {
      width.mockRestore();
      delete document.documentElement.dataset.theme;
    }
  });

  it('AUTH-F-002 a script that fails to load leaves no token, so the form shows AUTH-108', async () => {
    const check = createBotCheck();
    render(<Turnstile siteKey="site-key" label="Security check" check={check} />);
    document.head.querySelector('script')?.dispatchEvent(new Event('error'));
    expect(await check.nextToken()).toBeNull();
    // There is no widget to ask again, so the next press doesn't wait for one.
    check.renew();
    expect(await check.nextToken()).toBeNull();
  });

  it('AUTH-F-002 a script without the API counts as failed', async () => {
    const check = createBotCheck();
    render(<Turnstile siteKey="site-key" label="Security check" check={check} />);
    document.head.querySelector('script')?.dispatchEvent(new Event('load'));
    expect(await check.nextToken()).toBeNull();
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
  it('AUTH-F-008 every code has its message', () => {
    expect(failureMessage(fields.errors, { code: 'AUTH-105' })).toBe(
      'Too many attempts. Try again in 10 minutes.',
    );
    expect(failureMessage(fields.errors, { code: 'AUTH-109' })).toBe(
      'Your account is suspended until .',
    );
  });

  it('AUTH-F-009 only Next.js redirect errors are left alone', () => {
    expect(isRedirectError({ digest: 'NEXT_REDIRECT;push;/app;303;' })).toBe(true);
    expect(isRedirectError({ digest: 'NEXT_NOT_FOUND' })).toBe(false);
    expect(isRedirectError({ digest: 7 })).toBe(false);
    expect(isRedirectError(new Error('x'))).toBe(false);
    expect(isRedirectError(null)).toBe(false);
  });
});
