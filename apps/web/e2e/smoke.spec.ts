import { expect, test } from '@playwright/test';
import { NO_CONSENT, SIGNED_IN } from './journeys';
import { expectSoundPage, watchConsole } from './page-checks';
import { openPages, signedInPages } from './routes';
import { standInTurnstile } from './turnstile';

// @production marks the read-only checks of public pages, which the Release workflow also runs
// against production after each release (15.7 step 7, playwright.config.ts).
test.describe('public pages', { tag: ['@smoke', '@production'] }, () => {
  test('14.2-15 the home page renders with exactly one h1', async ({ page }) => {
    const problems = watchConsole(page);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Attendo · Attendance tracker for students');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Know exactly how many classes you can miss.',
    );
    expect(problems).toEqual([]);
  });

  test('14.2-15 an unknown path shows the 404 page', async ({ page }) => {
    const response = await page.goto('/no-such-page');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText("This page doesn't exist");
    await expect(page.getByRole('link', { name: 'Get help' })).toHaveAttribute('href', '/help');
    await page.getByRole('link', { name: 'Go to the home page' }).click();
    await expect(page).toHaveURL('/');
  });

  test('4.3 a malformed error code is a 404', async ({ page }) => {
    const response = await page.goto('/help/errors/not-a-code');
    expect(response?.status()).toBe(404);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`every open page (${colorScheme})`, { tag: ['@smoke', '@production'] }, () => {
    test.use({ colorScheme });
    // Sign-up and "Forgot password" load Turnstile: the stand-in keeps Cloudflare out of the run.
    test.beforeEach(async ({ page }) => {
      await standInTurnstile(page);
    });

    for (const path of openPages) {
      test(`A11Y-N-001 PUB-N-012 SEC-S-028 ${path} has one h1, no console errors or warnings, nothing the CSP blocked and no serious axe issues`, async ({
        page,
      }) => {
        await expectSoundPage(page, path);
      });
    }
  });

  // The signed-in pages, with the sessions signed-in.setup.ts keeps (TG15): every page under
  // /app as an onboarded student, and /welcome as the account with no consent yet. Journey 1
  // checks /onboarding (a new student's); the console needs staff with MFA (Stage 4).
  test.describe(`every app page for a student (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme, storageState: SIGNED_IN });

    for (const path of signedInPages.filter((page) => page.startsWith('/app'))) {
      test(`A11Y-N-001 PUB-N-012 SEC-S-028 ${path} has one h1, no console errors or warnings, nothing the CSP blocked and no serious axe issues`, async ({
        page,
      }) => {
        // The sync chip settles first (the student's first pull on this page).
        await expectSoundPage(page, path, () =>
          expect(page.getByRole('status', { name: 'Sync status' })).not.toBeEmpty(),
        );
      });
    }
  });

  test.describe(`the welcome page before consent (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme, storageState: NO_CONSENT });

    test('A11Y-N-001 PUB-N-012 SEC-S-028 /welcome has one h1, no console errors or warnings, nothing the CSP blocked and no serious axe issues', async ({
      page,
    }) => {
      await expectSoundPage(page, '/welcome');
    });
  });
}
