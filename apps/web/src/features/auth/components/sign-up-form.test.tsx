// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authCopy, fakeTurnstile, lateTurnstile } from '../../../test/auth-ui';
import { SignUpForm } from './sign-up-form';
import { SignUpScreen } from './sign-up-screen';

const actions = vi.hoisted(() => ({ signUpAction: vi.fn() }));
vi.mock('../server/actions', () => actions);
vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('../../../lib/public-env', () => ({
  publicEnv: { NEXT_PUBLIC_TURNSTILE_SITE_KEY: '1x00000000000000000000AA' },
}));
vi.mock('../../../lib/supabase/browser', () => ({
  createSupabaseBrowserClient: () => ({
    auth: { signInWithOAuth: () => Promise.resolve({ error: { message: 'provider is off' } }) },
  }),
}));

const { fields, consent } = await authCopy();

function renderForm() {
  return render(
    <SignUpForm
      copy={fields}
      consent={consent}
      submitLabel="Create account"
      turnstileSiteKey="1x00000000000000000000AA"
      whatNow={{ 'AUTH-110': <a href="/sign-in">Sign in</a> }}
    />,
  );
}

async function fillAll(password = 'correct horse battery') {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Your name'), '  Asha   Rao ');
  await user.type(screen.getByLabelText('Email'), 'Asha@Example.com');
  await user.type(screen.getByLabelText('Password'), password);
  await user.click(screen.getByLabelText("I'm 18 or older"));
  await user.click(screen.getByRole('checkbox', { name: /I accept the terms/u }));
  return user;
}

beforeEach(() => {
  actions.signUpAction.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  delete window.turnstile;
});

describe('AUTH-F-002 sign-up form', () => {
  it('AUTH-F-002 asks for a name, email, password, the 18+ confirmation, the terms and Turnstile', async () => {
    const turnstile = fakeTurnstile();
    renderForm();
    expect(screen.getByLabelText('Your name')).toBeTruthy();
    expect(screen.getByLabelText("I'm 18 or older").hasAttribute('required')).toBe(true);
    const terms = screen.getByRole('checkbox', { name: /I accept the terms/u });
    expect(terms.hasAttribute('required')).toBe(true);
    const termsLink = screen.getByRole('link', { name: /^terms ?\(opens in a new tab\)$/u });
    expect(termsLink.getAttribute('href')).toBe('/terms');
    // A half-filled form isn't lost by reading the terms.
    expect(termsLink.getAttribute('target')).toBe('_blank');
    expect(await screen.findByRole('group', { name: 'Security check' })).toBeTruthy();
    expect(turnstile.render).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ sitekey: '1x00000000000000000000AA', theme: 'auto' }),
    );
  });

  it('PRV-P-002 shows what is kept and why, linking to the privacy policy', () => {
    fakeTurnstile();
    renderForm();
    const notice = screen.getByRole('link', {
      name: /^What we collect and why ?\(opens in a new tab\)$/u,
    });
    expect(notice.getAttribute('href')).toBe('/privacy');
  });

  it('AUTH-F-008 a valid sign-up sends the checked input; the action opens /verify-email', async () => {
    fakeTurnstile();
    actions.signUpAction.mockRejectedValue(
      Object.assign(new Error('NEXT_REDIRECT'), {
        digest: 'NEXT_REDIRECT;push;/verify-email;303;',
      }),
    );
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(actions.signUpAction).toHaveBeenCalledWith({
      email: 'asha@example.com',
      password: 'correct horse battery',
      displayName: 'Asha Rao',
      ageConfirmed: true,
      termsAccepted: true,
      turnstileToken: 'turnstile-test-token',
    });
    expect(screen.queryByRole('alert')).toBeNull();
    // For "Resend email" there.
    expect(sessionStorage.getItem('attendo.verifyEmail')).toBe('asha@example.com');
  });

  it('AUTH-F-008 an address that has an account gets AUTH-110 on the form, with the ways in', async () => {
    const turnstile = fakeTurnstile();
    actions.signUpAction.mockResolvedValue({ ok: false, code: 'AUTH-110', fields: ['email'] });
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('An account with this email already exists. (AUTH-110)');
    expect(within(alert).getByRole('link', { name: 'Sign in' })).toBeTruthy();
    // /sign-in and /forgot-password start with the address; the spent token is renewed.
    expect(sessionStorage.getItem('attendo.verifyEmail')).toBe('asha@example.com');
    expect(turnstile.reset).toHaveBeenCalledWith('widget-1');
  });

  it('AUTH-F-002 without a Turnstile token the form shows AUTH-108 and sends nothing', async () => {
    fakeTurnstile(null);
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Security check failed. Please try again. (AUTH-108)',
    );
    expect(actions.signUpAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-002 a press before the security check is done keeps the button busy until it is', async () => {
    const { answer } = lateTurnstile();
    renderForm();
    const user = await fillAll();
    const create = screen.getByRole('button', { name: 'Create account' });
    await user.click(create);
    expect(create.getAttribute('aria-disabled')).toBe('true');
    expect(actions.signUpAction).not.toHaveBeenCalled();
    actions.signUpAction.mockResolvedValue({ ok: false, code: 'SYS-429' });
    answer('token-1');
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-429)');
    expect(actions.signUpAction).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ email: 'asha@example.com', turnstileToken: 'token-1' }),
    );
  });

  it('AUTH-F-008 Google refusing to start shows AUTH-107, until the next try has its answer', async () => {
    fakeTurnstile();
    actions.signUpAction.mockResolvedValue({ ok: true });
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Continue with Google' }));
    expect((await screen.findByRole('alert')).textContent).toContain('(AUTH-107)');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('AUTH-F-001 a password over 72 bytes gets AUTH-104 in the browser, before any call', async () => {
    fakeTurnstile();
    renderForm();
    const user = await fillAll('ü'.repeat(37));
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    const field = screen.getByLabelText('Password');
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText("Password doesn't meet the rules. (AUTH-104)")).toBeTruthy();
    // No ErrorNote announces it, so focus moves to the field, which reads out its error.
    expect(document.activeElement).toBe(field);
    expect(actions.signUpAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-002 an address the schema would refuse is stopped by the browser with a hint', async () => {
    fakeTurnstile();
    renderForm();
    const user = await fillAll();
    const email = screen.getByLabelText<HTMLInputElement>('Email');
    await user.clear(email);
    await user.type(email, 'asha@gmail');
    expect(email.validationMessage).toBe('Enter your full email address, like name@example.com.');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.queryByRole('alert')).toBeNull();
    expect(actions.signUpAction).not.toHaveBeenCalled();
  });

  it('AUTH-F-002 a name that is one letter once its spaces are tidied is stopped the same way', async () => {
    fakeTurnstile();
    renderForm();
    const user = await fillAll();
    const name = screen.getByLabelText<HTMLInputElement>('Your name');
    await user.clear(name);
    await user.type(name, '  a  ');
    expect(name.validationMessage).toBe(
      'Enter 2 to 60 characters, not counting spaces at the ends.',
    );
    await user.type(name, 'b');
    expect(name.validationMessage).toBe('');
    expect(name.validity.valid).toBe(true);
  });

  it('AUTH-F-001 a breached password names the breach, and the spent token is renewed', async () => {
    const turnstile = fakeTurnstile();
    actions.signUpAction.mockResolvedValue({
      ok: false,
      code: 'AUTH-104',
      fields: ['password'],
      breached: true,
    });
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(
      await screen.findByText(
        'This password has appeared in a data breach. Choose another one. (AUTH-104)',
      ),
    ).toBeTruthy();
    expect(turnstile.reset).toHaveBeenCalledWith('widget-1');
  });

  it('SYS-429 the rate limit shows above the button', async () => {
    fakeTurnstile();
    actions.signUpAction.mockResolvedValue({ ok: false, code: 'SYS-429' });
    renderForm();
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('(SYS-429)');
    expect(within(alert).queryByRole('link', { name: 'Sign in' })).toBeNull();
  });

  it.each([
    ['AUTH-110', 'Sign in the way you made it: with Google, or with your password.'],
    ['SYS-429', 'Or choose Continue with Google: it works without an email from us.'],
    ['SYS-500', 'Or choose Continue with Google: it works without an email from us.'],
  ])('AUTH-F-008 after %s the screen says how to go on', async (code, way) => {
    fakeTurnstile();
    actions.signUpAction.mockResolvedValue({ ok: false, code });
    render(await SignUpScreen());
    const user = await fillAll();
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(`(${code})`);
    expect(alert.textContent).toContain(way);
  });
});
