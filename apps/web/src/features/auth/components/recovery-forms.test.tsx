// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authCopy, fakeTurnstile, lateTurnstile } from '../../../test/auth-ui';
import { ForgotPasswordForm } from './forgot-password-form';
import { rememberEmail } from './remembered-email';
import { ResendForm, RESEND_WAIT_MS } from './resend-form';
import { ResetPasswordForm } from './reset-password-form';
import { WelcomeForm } from './welcome-form';

const actions = vi.hoisted(() => ({
  forgotPasswordAction: vi.fn(),
  resetPasswordAction: vi.fn(),
  resendVerificationAction: vi.fn(),
  recordConsentAction: vi.fn(),
}));
vi.mock('../server/actions', () => actions);
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));

const { fields, consent } = await authCopy();

beforeEach(() => {
  for (const action of Object.values(actions)) action.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  delete window.turnstile;
});

describe('AUTH-F-004 forgot password', () => {
  function renderForm() {
    render(
      <ForgotPasswordForm
        copy={fields}
        submitLabel="Send link"
        sentMessage="If an account exists, we've sent a link."
        turnstileSiteKey="1x00000000000000000000AA"
      />,
    );
  }

  /** An answer shows a moment before its try has ended, and a press in between does nothing. */
  const untilFree = (button: HTMLElement) =>
    waitFor(() => {
      expect(button.getAttribute('aria-disabled')).toBeNull();
    });

  it('AUTH-F-004 always answers "If an account exists, we have sent a link"', async () => {
    fakeTurnstile();
    actions.forgotPasswordAction.mockResolvedValue({ ok: true });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'Who@Example.com');
    await user.click(screen.getByRole('button', { name: 'Send link' }));
    expect(actions.forgotPasswordAction).toHaveBeenCalledWith({
      email: 'who@example.com',
      turnstileToken: 'turnstile-test-token',
    });
    expect((await screen.findByRole('status')).textContent).toBe(
      "If an account exists, we've sent a link.",
    );
  });

  it('AUTH-F-004 AUTH-F-008 starts with the address a sign-up used in this tab', () => {
    fakeTurnstile();
    rememberEmail('asha@example.com');
    renderForm();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('asha@example.com');
  });

  it('AUTH-F-004 a failed security check shows AUTH-108 and renews the token', async () => {
    const turnstile = fakeTurnstile();
    actions.forgotPasswordAction.mockResolvedValue({ ok: false, code: 'AUTH-108' });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'who@example.com');
    await user.click(screen.getByRole('button', { name: 'Send link' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-108)');
    expect(turnstile.reset).toHaveBeenCalled();
  });

  it('AUTH-F-004 a check that fails in the browser: AUTH-108 without a call, and a new check', async () => {
    const turnstile = fakeTurnstile(null);
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'who@example.com');
    const send = screen.getByRole('button', { name: 'Send link' });
    await user.click(send);
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-108)');
    expect(turnstile.reset).toHaveBeenCalledExactlyOnceWith('widget-1');
    // The next press waits for that one.
    await untilFree(send);
    await user.click(send);
    expect(send.getAttribute('aria-disabled')).toBe('true');
    expect(actions.forgotPasswordAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-004 a check that can not be shown: AUTH-108 at every press, without a wait', async () => {
    const turnstile = fakeTurnstile();
    turnstile.render.mockReturnValue(undefined);
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'who@example.com');
    const send = screen.getByRole('button', { name: 'Send link' });
    for (let press = 1; press <= 2; press += 1) {
      await user.click(send);
      expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-108)');
      await untilFree(send);
    }
    expect(turnstile.reset).not.toHaveBeenCalled();
  });

  describe('AUTH-F-004 a press that comes before the check is done', () => {
    /** Types the address and presses. */
    async function pressEarly(user = userEvent.setup()) {
      const turnstile = lateTurnstile();
      renderForm();
      await user.type(screen.getByLabelText('Email'), 'who@example.com');
      const send = screen.getByRole('button', { name: 'Send link' });
      const press = async () => {
        await untilFree(send);
        await user.click(send);
        expect(send.getAttribute('aria-disabled')).toBe('true');
        expect(actions.forgotPasswordAction).not.toHaveBeenCalled();
      };
      await press();
      return { ...turnstile, user, send, press };
    }

    it('AUTH-F-004 waits for its token, also after a try that failed or never came back', async () => {
      actions.forgotPasswordAction
        .mockResolvedValueOnce({ ok: false, code: 'SYS-429' })
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ ok: false, code: 'SYS-500' });
      const { send, press, answer } = await pressEarly();
      for (const [token, code] of [
        ['token-1', 'SYS-429'],
        ['token-2', 'SYS-900'],
        ['token-3', 'SYS-500'],
      ] as const) {
        if (token !== 'token-1') await press();
        answer(token);
        await waitFor(() => {
          expect(screen.getByRole('alert').textContent).toContain(`(${code})`);
          expect(send.getAttribute('aria-disabled')).toBeNull();
        });
        expect(actions.forgotPasswordAction).toHaveBeenCalledExactlyOnceWith({
          email: 'who@example.com',
          turnstileToken: token,
        });
        actions.forgotPasswordAction.mockClear();
      }
    });

    it('AUTH-F-004 waits for a new token when the last one has expired', async () => {
      const { answer } = lateTurnstile();
      renderForm();
      const user = userEvent.setup();
      await user.type(screen.getByLabelText('Email'), 'who@example.com');
      answer('token-1');
      answer();
      const send = screen.getByRole('button', { name: 'Send link' });
      await user.click(send);
      // A check that begins again isn't an answer either.
      answer();
      expect(send.getAttribute('aria-disabled')).toBe('true');
      expect(screen.queryByRole('alert')).toBeNull();
      actions.forgotPasswordAction.mockResolvedValue({ ok: true });
      answer('token-2');
      await screen.findByRole('status');
      expect(actions.forgotPasswordAction).toHaveBeenCalledExactlyOnceWith({
        email: 'who@example.com',
        turnstileToken: 'token-2',
      });
    });

    it('AUTH-F-004 sends what the field holds by then', async () => {
      actions.forgotPasswordAction.mockResolvedValue({ ok: true });
      const { user, answer } = await pressEarly();
      await user.type(screen.getByLabelText('Email'), '.in');
      answer('token-1');
      await screen.findByRole('status');
      expect(actions.forgotPasswordAction).toHaveBeenCalledExactlyOnceWith({
        email: 'who@example.com.in',
        turnstileToken: 'token-1',
      });
    });

    it('AUTH-F-004 sends nothing once the student has left', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const { answer } = await pressEarly(
        userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) }),
      );
      cleanup();
      answer('token-1');
      await vi.advanceTimersByTimeAsync(10_000);
      expect(actions.forgotPasswordAction).not.toHaveBeenCalled();
    });

    it('AUTH-F-004 gives up after ten seconds of its own (AUTH-108), as when the check wants a tick', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      actions.forgotPasswordAction.mockResolvedValue({ ok: false, code: 'SYS-429' });
      const { api, send, press, answer } = await pressEarly(
        userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) }),
      );
      await act(() => vi.advanceTimersByTimeAsync(5_000));
      answer('token-1');
      expect((await screen.findByRole('alert')).textContent).toContain('(SYS-429)');
      actions.forgotPasswordAction.mockClear();
      await press();
      await act(() => vi.advanceTimersByTimeAsync(9_000));
      expect(send.getAttribute('aria-disabled')).toBe('true');
      await act(() => vi.advanceTimersByTimeAsync(1_000));
      expect(send.getAttribute('aria-disabled')).toBeNull();
      expect(screen.getByRole('alert').textContent).toContain('(AUTH-108)');
      expect(actions.forgotPasswordAction).not.toHaveBeenCalled();
      // The check goes on (only the first token was renewed), so another press waits again.
      expect(api.reset).toHaveBeenCalledTimes(1);
      await press();
      answer('token-2');
      await waitFor(() => {
        expect(actions.forgotPasswordAction).toHaveBeenCalledTimes(1);
      });
    });
  });
});

describe('AUTH-F-004 new password', () => {
  function renderForm() {
    render(
      <ResetPasswordForm
        copy={fields}
        submitLabel="Save password"
        newLinkLabel="Ask for a new link"
      />,
    );
  }

  it('AUTH-F-004 an expired link offers a new one (AUTH-103)', async () => {
    actions.resetPasswordAction.mockResolvedValue({ ok: false, code: 'AUTH-103' });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('New password'), 'a brand new password');
    await user.click(screen.getByRole('button', { name: 'Save password' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-103)');
    expect(screen.getByRole('link', { name: 'Ask for a new link' }).getAttribute('href')).toBe(
      '/forgot-password',
    );
  });

  it('AUTH-F-004 a short password gets AUTH-104 before any call', async () => {
    renderForm();
    const user = userEvent.setup();
    screen
      .getByRole('button', { name: 'Save password' })
      .closest('form')
      ?.setAttribute('novalidate', '');
    await user.type(screen.getByLabelText('New password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Save password' }));
    expect(await screen.findByText("Password doesn't meet the rules. (AUTH-104)")).toBeTruthy();
    expect(actions.resetPasswordAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-004 a valid password goes to the action', async () => {
    actions.resetPasswordAction.mockResolvedValue({ ok: true });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('New password'), 'a brand new password');
    await user.click(screen.getByRole('button', { name: 'Save password' }));
    expect(actions.resetPasswordAction).toHaveBeenCalledWith({ password: 'a brand new password' });
  });
});

describe('AUTH-F-003 resend the verification email', () => {
  function renderForm() {
    render(
      <ResendForm
        copy={fields}
        submitLabel="Resend email"
        sentMessage="We've sent a new link."
        waitMessage="You can send another one in a minute."
      />,
    );
  }

  it('AUTH-F-003 offers the address the sign-up used, from this tab only', () => {
    rememberEmail('asha@example.com');
    renderForm();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('asha@example.com');
  });

  it('AUTH-F-003 waits a minute after a sign-up in this tab, whose email is on its way', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    rememberEmail('asha@example.com');
    renderForm();
    const button = screen.getByRole('button', { name: 'Resend email' });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('status').textContent).toBe('You can send another one in a minute.');
    act(() => {
      vi.advanceTimersByTime(RESEND_WAIT_MS);
    });
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('AUTH-F-003 another address than the sign-up used can go at once', async () => {
    rememberEmail('asha@example.com');
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), '.in');
    expect(screen.getByRole('button', { name: 'Resend email' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('AUTH-F-003 sends it, then waits a minute before the next one', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    actions.resendVerificationAction.mockResolvedValue({ ok: true });
    renderForm();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Resend email' }));
    expect(actions.resendVerificationAction).toHaveBeenCalledWith({ email: 'asha@example.com' });
    const status = await screen.findByRole('status');
    expect(status.textContent).toContain('You can send another one in a minute.');
    expect(screen.getByRole('button', { name: 'Resend email' }).hasAttribute('disabled')).toBe(
      true,
    );
    act(() => {
      vi.advanceTimersByTime(RESEND_WAIT_MS);
    });
    expect(screen.getByRole('button', { name: 'Resend email' }).hasAttribute('disabled')).toBe(
      false,
    );
  });

  it('SYS-429 past the limits shows the rate limit', async () => {
    actions.resendVerificationAction.mockResolvedValue({ ok: false, code: 'SYS-429' });
    renderForm();
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Email'), 'asha@example.com');
    await user.click(screen.getByRole('button', { name: 'Resend email' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-429)');
  });
});

describe('AUTH-F-002 /welcome for Google sign-ups', () => {
  function renderForm(name = 'Asha Rao') {
    render(
      <WelcomeForm copy={fields} consent={consent} submitLabel="Continue" suggestedName={name} />,
    );
  }

  it('AUTH-F-002 starts with the Google name and records the consent', async () => {
    actions.recordConsentAction.mockResolvedValue({ ok: true, redirectTo: '/onboarding' });
    renderForm();
    expect(screen.getByLabelText<HTMLInputElement>('Your name').value).toBe('Asha Rao');
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("I'm 18 or older"));
    await user.click(screen.getByRole('checkbox', { name: /I accept the terms/u }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(actions.recordConsentAction).toHaveBeenCalledWith({
      displayName: 'Asha Rao',
      ageConfirmed: true,
      termsAccepted: true,
    });
  });

  it('PRV-P-002 without both boxes nothing is recorded', async () => {
    renderForm();
    const user = userEvent.setup();
    screen
      .getByRole('button', { name: 'Continue' })
      .closest('form')
      ?.setAttribute('novalidate', '');
    await user.click(screen.getByLabelText("I'm 18 or older"));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(actions.recordConsentAction).not.toHaveBeenCalled();
  });

  it('SYS-500 a server failure shows above the button', async () => {
    actions.recordConsentAction.mockResolvedValue({ ok: false, code: 'SYS-500' });
    renderForm();
    const user = userEvent.setup();
    await user.click(screen.getByLabelText("I'm 18 or older"));
    await user.click(screen.getByRole('checkbox', { name: /I accept the terms/u }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-500)');
  });
});
