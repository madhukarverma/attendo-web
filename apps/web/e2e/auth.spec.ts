import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { watchConsole } from './page-checks';
import { hold, openWithoutScripts } from './slow-network';
import { REFUSED_TOKEN, standInTurnstile } from './turnstile';

// The auth screens in a real browser (TG8), against the local Supabase (14.1): the forms' own
// checks, the server's refusals (a bot check that didn't pass, a wrong password) and the
// callback codes. Journey 1 itself, from sign-up to Home, is in journey-sign-up.spec.ts.

/** The form's error note. Next.js's route announcer is an alert too, so the role alone is two. */
function note(page: Page) {
  return page.locator('.ui-error-note[role="alert"]');
}

test.beforeEach(async ({ page }) => {
  await standInTurnstile(page);
});

test.describe('auth screens', { tag: '@smoke' }, () => {
  test('14.2-1 sign-up: the form checks itself, then the server refuses an unverified bot check', async ({
    page,
  }) => {
    const problems = watchConsole(page);
    await standInTurnstile(page, REFUSED_TOKEN);
    await page.goto('/sign-up');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Create your account');
    await expect(page.getByText('Security check stand-in')).toBeVisible();

    await page.getByLabel('Your name').fill('Asha Rao');
    await page.getByLabel('Email').fill('asha@example.com');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill('abcdefghij');
    await expect(page.getByText('Password strength: weak')).toBeVisible();
    await password.fill('Correct-Horse-Battery-9');
    await expect(page.getByText('Password strength: strong')).toBeVisible();

    // The browser's own check stops a form without the two confirmations.
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByLabel("I'm 18 or older")).toHaveJSProperty('validity.valid', false);

    await page.getByLabel("I'm 18 or older").check();
    await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(note(page)).toContainText('Security check failed. Please try again. (AUTH-108)');
    await expect(page).toHaveURL('/sign-up');
    expect(problems).toEqual([]);
  });

  test('AUTH-F-001 SEC-S-024 sign-in typed and sent before the scripts load reaches the server, never the address', async ({
    page,
  }) => {
    const problems = watchConsole(page);
    const addresses: string[] = [];
    page.on('request', (request) => addresses.push(request.url()));
    const letScriptsGo = await openWithoutScripts(page, '/sign-in');
    await page.getByLabel('Email').fill('nobody@example.com');
    await page.getByLabel('Password').fill('a long password');
    const sent = page.waitForRequest((request) => request.method() === 'POST');
    // As a phone keyboard's Go key does. The next test presses the button.
    await page.getByLabel('Password').press('Enter');
    letScriptsGo();
    // An empty form would get the same code without asking the server.
    expect((await sent).postData()).toContain('nobody@example.com');
    await expect(note(page)).toContainText('Email or password is wrong. (AUTH-101)');
    await expect(page).toHaveURL('/sign-in');
    expect(addresses.filter((address) => /nobody|long/u.test(address))).toEqual([]);
    expect(problems).toEqual([]);
  });

  test('AUTH-F-001 SEC-S-024 sign-up keeps what was typed, ticked and sent before the scripts load', async ({
    page,
  }) => {
    const problems = watchConsole(page);
    await standInTurnstile(page, REFUSED_TOKEN);
    const letBotCheckGo = await hold(page, 'https://challenges.cloudflare.com/**');
    const letScriptsGo = await openWithoutScripts(page, '/sign-up');
    await page.getByLabel('Your name').fill('Asha Rao');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Password', { exact: true }).fill('Correct-Horse-Battery-9');
    const age = page.getByLabel("I'm 18 or older");
    const terms = page.getByRole('checkbox', { name: /I accept the terms/u });
    await age.check();
    await terms.check();
    const create = page.getByRole('button', { name: 'Create account' });
    await create.click();
    letScriptsGo();
    // The early press counts, and waits for the bot check, which isn't there yet.
    await expect(create).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByText('Password strength: strong')).toBeVisible();
    await expect(age).toBeChecked();
    await expect(terms).toBeChecked();

    // A form that had lost a field or a tick would stop here with SYS-900.
    const sent = page.waitForRequest((request) => request.method() === 'POST');
    letBotCheckGo();
    expect((await sent).postData()).toContain('asha@example.com');
    await expect(note(page)).toContainText('(AUTH-108)');
    await expect(page).toHaveURL('/sign-up');
    expect(problems).toEqual([]);
  });

  test('AUTH-F-008 a code from the callback shows; any other value is ignored', async ({
    page,
  }) => {
    await page.goto('/sign-in?error=AUTH-106');
    await expect(note(page)).toContainText('Google sign-in was cancelled. (AUTH-106)');
    await page.goto('/sign-in?error=%3Cscript%3E');
    await expect(note(page)).toHaveCount(0);
  });

  test('AUTH-F-003 /verify-email offers "Resend email"', async ({ page }) => {
    await page.goto('/verify-email');
    await expect(page.getByText("We've sent you a link.")).toBeVisible();
    const main = page.getByRole('main');
    await expect(main.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/sign-in');
    await expect(page.getByRole('button', { name: 'Resend email' })).toBeVisible();
  });

  test('AUTH-F-004 forgot password asks for the email and the bot check', async ({ page }) => {
    await standInTurnstile(page, REFUSED_TOKEN);
    await page.goto('/forgot-password');
    await expect(page.getByText('Security check stand-in')).toBeVisible();
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByRole('button', { name: 'Send link' }).click();
    await expect(note(page)).toContainText('(AUTH-108)');
  });

  // The address is filled in after a sign-up in this tab, so the press can come at once.
  test('AUTH-F-004 a press before the bot check is ready waits for it, and holds nobody up', async ({
    page,
  }) => {
    await standInTurnstile(page);
    const letBotCheckGo = await hold(page, 'https://challenges.cloudflare.com/**');
    const send = page.getByRole('button', { name: 'Send link' });
    async function pressEarly() {
      await page.getByLabel('Email').fill('no-account@example.com');
      await send.click();
      await expect(send).toHaveAttribute('aria-disabled', 'true');
    }
    // Not until its load event, which would wait for the check's script too.
    await page.goto('/forgot-password', { waitUntil: 'commit' });
    await pressEarly();
    await page.getByRole('link', { name: 'Back to sign in' }).click();
    await expect(page).toHaveURL('/sign-in');
    await page.getByRole('link', { name: 'Forgot your password?' }).click();
    await expect(page).toHaveURL('/forgot-password');
    await pressEarly();
    letBotCheckGo();
    await expect(page.getByRole('status')).toContainText(
      "If an account exists, we've sent a link.",
    );
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`auth screens with an error shown (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });

    test('A11Y-N-001 the sign-up form with its error note has no axe issues', async ({ page }) => {
      await standInTurnstile(page, REFUSED_TOKEN);
      await page.goto('/sign-up');
      await page.getByLabel('Your name').fill('Asha Rao');
      await page.getByLabel('Email').fill('asha@example.com');
      await page.getByLabel('Password', { exact: true }).fill('Correct-Horse-Battery-9');
      await page.getByLabel("I'm 18 or older").check();
      await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(note(page)).toBeVisible();
      // The answer's title can come 0.3 s after its page (see seriousAxeIssues).
      await expect(page).toHaveTitle(/\S/u);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
    });
  });
}
