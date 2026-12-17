import { expect, test as setup } from '@playwright/test';
import { chooseSemesterOne, finishOnboarding, SIGNED_IN, signIn } from './journeys';

// Signs a seeded student in once per run (14.3) and keeps the session in SIGNED_IN, for the tests
// that only look at the app's pages (shell.spec.ts uses it). On a fresh stack the student
// onboards first; one who did in an earlier run on the same stack goes straight to Home.

setup('14.3 a seeded student signs in and reaches Home', { tag: '@smoke' }, async ({ page }) => {
  await signIn(page, 'student2@example.com');
  if (new URL(page.url()).pathname === '/onboarding') {
    await chooseSemesterOne(page);
    await finishOnboarding(page);
  }
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Home');
  await page.context().storageState({ path: SIGNED_IN });
});
