import { expect, test } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding } from './journeys';
import { mailedLink } from './mailpit';
import { seriousAxeIssues } from './page-checks';
import { standInTurnstile } from './turnstile';

// Journey 1 (14.2, @smoke) against the local Supabase (14.1): sign up with email, open the
// verification mail from Mailpit, onboard (a reload on the subjects step resumes there, TG11)
// and reach Home with the welcome card. The first onboarding step gets axe in both themes: only
// a new student sees /onboarding. Each run signs up a new address and password, so a run
// against a stack that already has users still starts from nothing.

test.describe('14.2-1 sign up with email, verify, onboard, reach Home', { tag: '@smoke' }, () => {
  test('AUTH-F-001 AUTH-F-003 ONB-F-001 ONB-F-005 A11Y-N-001 a new student goes from sign-up to Home', async ({
    page,
  }) => {
    test.slow();
    const id = crypto.randomUUID().slice(0, 8);
    const email = `journey1-${id}@example.com`;
    await standInTurnstile(page);

    await page.goto('/sign-up');
    await page.getByLabel('Your name').fill('Asha Rao');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(`Journey-${crypto.randomUUID()}`);
    await page.getByLabel("I'm 18 or older").check();
    await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL('/verify-email');

    await page.goto(await mailedLink(email, 'Confirm your email address'));
    await expect(page).toHaveURL('/onboarding');
    await expect(page.getByRole('heading', { name: 'Your college' })).toBeVisible();
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page)).toEqual([]);
    }

    await chooseSemesterOne(page);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible();
    await finishOnboarding(page);
    await expect(page.getByText("You're all set")).toBeVisible();
  });
});
