import { expect, test } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, signUp } from './journeys';
import { mailedLink } from './mailpit';
import { seriousAxeIssues } from './page-checks';

// Journey 1 (14.2, @smoke) against the local Supabase (14.1): sign up with email, open the
// verification mail from Mailpit, onboard (a reload on the subjects step resumes there, TG11)
// and reach Home with the welcome card. The first onboarding step gets axe in both themes: only
// a new student sees /onboarding. Each run signs up a new address and password, so a run
// against a stack that already has users still starts from nothing.

/** The subjects of the auth emails (supabase/config.jsonc). */
const CONFIRM = 'Confirm your email for Attendo';
const RESET = 'Reset your Attendo password';

function newAddress(): string {
  return `journey1-${crypto.randomUUID().slice(0, 8)}@example.com`;
}

test.describe('14.2-1 sign up with email, verify, onboard, reach Home', { tag: '@smoke' }, () => {
  test('AUTH-F-001 AUTH-F-003 ONB-F-001 ONB-F-005 A11Y-N-001 a new student goes from sign-up to Home', async ({
    page,
  }) => {
    test.slow();
    const email = newAddress();
    await signUp(page, email);

    await page.goto(await mailedLink(email, CONFIRM));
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

  // A mail app often opens links in a browser of its own, which has none of the sign-up's
  // cookies, and minutes later: the links carry all that the callback needs.
  test('AUTH-F-003 AUTH-F-004 SEC-S-014 the links in both auth emails work in another browser, once', async ({
    page,
    browser,
  }) => {
    test.slow();
    const email = newAddress();
    await signUp(page, email);

    const confirm = await mailedLink(email, CONFIRM);
    const other = await browser.newPage();
    await other.goto(confirm);
    await expect(other).toHaveURL('/onboarding');
    await other.context().close();

    await page.goto('/forgot-password');
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Send link' }).click();
    await expect(page.getByRole('status')).toContainText(
      "If an account exists, we've sent a link.",
    );
    const reset = await mailedLink(email, RESET);
    const third = await browser.newPage();
    await third.goto(reset);
    await expect(third).toHaveURL('/reset-password');
    await expect(third.getByLabel('New password')).toBeVisible();
    await third.context().close();

    for (const used of [confirm, reset]) {
      await page.goto(used);
      await expect(page).toHaveURL('/sign-in?error=AUTH-103');
    }
  });
});
