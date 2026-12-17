import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { SIGNED_IN } from './journeys';
import { openPages, signedInPages } from './routes';
import { standInTurnstile } from './turnstile';

/** Collects console errors and uncaught exceptions while a test runs. */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** The serious and critical axe issues on the page as it is now. */
async function seriousAxeIssues(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, help, nodes }) => `${id}: ${help} (${String(nodes.length)})`);
}

test.describe('public pages', { tag: '@smoke' }, () => {
  test('14.2-15 the home page renders with exactly one h1', async ({ page }) => {
    const errors = watchErrors(page);
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle('Attendo · Attendance tracker for students');
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Know exactly how many classes you can miss.',
    );
    expect(errors).toEqual([]);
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
  test.describe(`every open page (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });
    // Sign-up and "Forgot password" load Turnstile: the stand-in keeps Cloudflare out of the run.
    test.beforeEach(async ({ page }) => {
      await standInTurnstile(page);
    });

    for (const path of openPages) {
      test(`A11Y-N-001 PUB-N-012 ${path} has one h1, no console errors and no serious axe issues`, async ({
        page,
      }) => {
        const errors = watchErrors(page);
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await expect(page.locator('h1')).toHaveCount(1);

        expect(await seriousAxeIssues(page)).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });

  // The pages under /app as the seeded student signed in by signed-in.setup.ts (TG15). The
  // others in signedInPages send an onboarded student on (/welcome, /onboarding) or need staff.
  test.describe(`every app page for a student (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme, storageState: SIGNED_IN });

    for (const path of signedInPages.filter((page) => page.startsWith('/app'))) {
      test(`A11Y-N-001 PUB-N-012 ${path} has one h1, no console errors and no serious axe issues`, async ({
        page,
      }) => {
        const errors = watchErrors(page);
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await expect(page).toHaveURL(path);
        await expect(page.locator('h1')).toHaveCount(1);
        // The sync chip settles first (the student's first pull on this page).
        await expect(page.getByRole('status', { name: 'Sync status' })).not.toBeEmpty();

        expect(await seriousAxeIssues(page)).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}
