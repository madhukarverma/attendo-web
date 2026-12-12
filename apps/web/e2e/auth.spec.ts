import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { standInTurnstile } from './turnstile';

// The auth screens in a real browser (TG8): the sign-up part of journey 1 (14.2) up to the
// server's answer, the other screens' forms, and the callback codes. The rest of journey 1
// (the verification mail through Mailpit, onboarding, Home) needs a local Supabase and lands
// with TG15. This job has none, so the server's calls fail closed: Turnstile's check refuses
// the stand-in token (AUTH-108) and sign-in can't reach Supabase (SYS-500).

/** The form's error note. Next.js's route announcer is an alert too, so the role alone is two. */
function note(page: Page) {
  return page.locator('.ui-error-note[role="alert"]');
}

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test.beforeEach(async ({ page }) => {
  await standInTurnstile(page);
});

test.describe('auth screens', { tag: '@smoke' }, () => {
  test('14.2-1 sign-up: the form checks itself, then the server refuses an unverified bot check', async ({
    page,
  }) => {
    const errors = watchErrors(page);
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
    expect(errors).toEqual([]);
  });

  test('AUTH-F-001 sign-in runs the server action and shows its code', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByLabel('Password').fill('a long password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(note(page)).toContainText('(SYS-500)');
    await expect(page.getByRole('link', { name: 'Report this problem' })).toHaveAttribute(
      'href',
      '/help/errors/SYS-500',
    );
    expect(errors).toEqual([]);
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
    await expect(page.getByText('Check your inbox to finish signing up.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in instead.' })).toHaveAttribute(
      'href',
      '/sign-in',
    );
    await expect(page.getByRole('button', { name: 'Resend email' })).toBeVisible();
  });

  test('AUTH-F-004 forgot password asks for the email and the bot check', async ({ page }) => {
    await page.goto('/forgot-password');
    await expect(page.getByText('Security check stand-in')).toBeVisible();
    await page.getByLabel('Email').fill('asha@example.com');
    await page.getByRole('button', { name: 'Send link' }).click();
    await expect(note(page)).toContainText('(AUTH-108)');
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`auth screens with an error shown (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });

    test('A11Y-N-001 the sign-up form with its error note has no axe issues', async ({ page }) => {
      await page.goto('/sign-up');
      await page.getByLabel('Your name').fill('Asha Rao');
      await page.getByLabel('Email').fill('asha@example.com');
      await page.getByLabel('Password', { exact: true }).fill('Correct-Horse-Battery-9');
      await page.getByLabel("I'm 18 or older").check();
      await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
      await page.getByRole('button', { name: 'Create account' }).click();
      await expect(note(page)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
    });
  });
}
