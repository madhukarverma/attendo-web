import { expect, test as setup } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, NO_CONSENT, SIGNED_IN, signIn } from './journeys';

// Signs two seeded accounts in once per run (14.3) and keeps their sessions, for the tests that
// only look at pages: a student in SIGNED_IN (shell.spec.ts and smoke.spec.ts use it), and in
// NO_CONSENT the account that hasn't given consent yet, for /welcome. On a fresh stack the
// student onboards first; one who did in an earlier run on the same stack goes straight to Home.

setup('14.3 a seeded student signs in and reaches Home', { tag: '@smoke' }, async ({ page }) => {
  await signIn(page, 'student2@example.com');
  if (new URL(page.url()).pathname === '/onboarding') {
    await chooseSemesterOne(page);
    await finishOnboarding(page);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Home');
  await page.context().storageState({ path: SIGNED_IN });
});

setup(
  '14.3 an account with no consent yet signs in and lands on /welcome',
  { tag: '@smoke' },
  async ({ page }) => {
    await signIn(page, 'student6@example.com');
    await expect(page).toHaveURL('/welcome');
    await page.context().storageState({ path: NO_CONSENT });
  },
);
