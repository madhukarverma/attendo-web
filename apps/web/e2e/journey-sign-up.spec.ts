import { expect, test, type Page } from '@playwright/test';
import {
  chooseSemesterOne,
  finishOnboarding,
  newPassword,
  sendSignIn,
  sendSignUp,
  signUp,
} from './journeys';
import { CONFIRM_MAIL, mailedLink, RESET_MAIL } from './mailpit';
import { errorAlert, seriousAxeIssues } from './page-checks';

// Journey 1 (14.2, @smoke) against the local Supabase (14.1): sign up with email, open the
// verification mail from Mailpit, onboard (a reload on the subjects step resumes there, TG11)
// and reach Home with the welcome card. The first onboarding step gets axe in both themes: only
// a new student sees /onboarding. Each run signs up a new address and password, so a run
// against a stack that already has users still starts from nothing. Then what sign-up does with
// an address it already knows (ADR-0037): one with an account, and one still to be confirmed.

function newAddress(): string {
  return `journey1-${crypto.randomUUID().slice(0, 8)}@example.com`;
}

/** The sign-up this browser remembers (ADR-0037): its mark, and when it last asked for the mail. */
async function rememberedSignUp(page: Page): Promise<string[]> {
  const cookies = await page.context().cookies();
  return cookies.find(({ name }) => name === 'attendo-sign-up')?.value.split('.') ?? [];
}

test.describe('14.2-1 sign up with email, verify, onboard, reach Home', { tag: '@smoke' }, () => {
  test('AUTH-F-001 AUTH-F-003 ONB-F-001 ONB-F-005 A11Y-N-001 a new student goes from sign-up to Home', async ({
    page,
  }) => {
    test.slow();
    const email = newAddress();
    await signUp(page, email);

    await page.goto(await mailedLink(email, CONFIRM_MAIL));
    await expect(page).toHaveURL('/onboarding');
    await expect(page.getByRole('heading', { name: 'Your college' })).toBeVisible();
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page)).toEqual([]);
    }

    await chooseSemesterOne(page);
    const course = page.getByRole('checkbox', { name: /^CA719 / });
    await course.uncheck();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible();
    // A tick that isn't saved lasts a reload (D4). The server doesn't know it, so once it shows the
    // step's scripts run: until then it takes no press (ADR-0035).
    await expect(course).not.toBeChecked();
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

    const confirm = await mailedLink(email, CONFIRM_MAIL);
    // A mail scanner's look at the link leaves it for the student.
    expect((await page.request.head(confirm)).status()).toBe(200);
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
    const reset = await mailedLink(email, RESET_MAIL);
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

  test('AUTH-F-008 A11Y-N-001 an email that has an account says so on the form, with the ways in', async ({
    page,
  }) => {
    test.slow();
    // A seeded student's address, confirmed. Capitals and spaces don't make it another one.
    await sendSignUp(page, ' Student2@Example.COM ', newPassword());
    const note = errorAlert(page, 'AUTH-110');
    await expect(note).toContainText('An account with this email already exists. (AUTH-110)');
    await expect(page).toHaveURL('/sign-up');
    for (const colorScheme of ['dark', 'light'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page)).toEqual([]);
    }

    for (const [link, screen] of [
      ['Set a password', '/forgot-password'],
      ['Sign in', '/sign-in'],
    ] as const) {
      await sendSignUp(page, 'student2@example.com', newPassword());
      await note.getByRole('link', { name: link }).click();
      await expect(page).toHaveURL(screen);
      await expect(page.getByLabel('Email')).toHaveValue('student2@example.com');
    }
  });

  // Supabase keeps the first sign-up's password, whoever chose it, and drops the second one's.
  test('AUTH-F-003 A11Y-N-001 after two sign-ups with two passwords, the student chooses one, and the first is dead', async ({
    page,
    browser,
  }) => {
    test.slow();
    const email = newAddress();
    const [first, second] = [newPassword(), newPassword()];
    await signUp(page, email, first);
    await sendSignUp(page, email, second);
    await expect(page).toHaveURL('/verify-email?again=1');
    await expect(page.getByText('This address signed up before')).toBeVisible();

    await page.goto(await mailedLink(email, CONFIRM_MAIL));
    await expect(page).toHaveURL('/reset-password?confirmed=1');
    await expect(page.getByRole('heading', { name: 'Choose your password' })).toBeVisible();
    expect(await seriousAxeIssues(page)).toEqual([]);

    // Whoever chose the first password is out already, even if the student never saves theirs.
    const other = await browser.newPage();
    await sendSignIn(other, email, first);
    await expect(errorAlert(other, 'AUTH-101')).toContainText('Made your account with Google?');

    await page.getByLabel('New password').fill(second);
    await page.getByRole('button', { name: 'Save password' }).click();
    await expect(page).toHaveURL('/onboarding');
    await sendSignIn(other, email, second);
    await expect(other).toHaveURL('/onboarding');
    await other.context().close();
  });

  test('AUTH-F-003 after two sign-ups with one password and "Resend email", the link goes straight on', async ({
    page,
    context,
  }) => {
    test.slow();
    const email = newAddress();
    const password = newPassword();
    await signUp(page, email, password);
    const first = await rememberedSignUp(page);
    await sendSignUp(page, email, password);
    await expect(page).toHaveURL('/verify-email?again=1');
    const second = await rememberedSignUp(page);

    // A new tab doesn't know that a mail has just gone out, so the button doesn't wait.
    const tab = await context.newPage();
    await tab.goto('/verify-email');
    await tab.getByLabel('Email').fill(email);
    await tab.getByRole('button', { name: 'Resend email' }).click();
    await expect(tab.getByRole('status')).toContainText('a new link is on its way');
    const third = await rememberedSignUp(page);

    // One sign-up, three mails: the browser knows of each.
    expect(first).toHaveLength(2);
    for (const [earlier, later] of [
      [first, second],
      [second, third],
    ] as const) {
      expect(later[0]).toBe(earlier[0]);
      expect(Number(later[1])).toBeGreaterThan(Number(earlier[1]));
    }

    await page.goto(await mailedLink(email, CONFIRM_MAIL));
    await expect(page).toHaveURL('/onboarding');
    expect(await rememberedSignUp(page)).toEqual([]);
  });
});
