import { expect, type Page } from '@playwright/test';
import path from 'node:path';
import { standInTurnstile } from './turnstile';

// Steps the journeys share (14.2): signing in as a seeded user (14.3, `pnpm seed:test-users`),
// signing up with email, and onboarding as a new student would (8.2): NIT Trichy, MCA Semester
// I, the subjects offered, no class group. The seeded users start un-onboarded.
// signed-in.setup.ts onboards its student only when needed, but the academics journey expects
// its student new, so running it again needs a fresh stack: CI starts one per job; locally,
// `supabase db reset` and seed the users again.

/** A seeded student's session, saved by signed-in.setup.ts for `test.use({ storageState })`. */
export const SIGNED_IN = path.join(import.meta.dirname, '.auth', 'student.json');

/** The session of the seeded account with no consent yet (student6), on /welcome. */
export const NO_CONSENT = path.join(import.meta.dirname, '.auth', 'no-consent.json');

/** The password the users were seeded with, from the same TEST_USER_PASSWORD as the script. */
function testUserPassword(): string {
  const password = process.env.TEST_USER_PASSWORD;
  if (password === undefined || password === '') {
    throw new Error('TEST_USER_PASSWORD is not set: use the one the test users were seeded with.');
  }
  return password;
}

/**
 * The seeded student of each journey that changes its student (14.3), by browser project: the
 * files run side by side, so no two may share one.
 */
const STUDENTS = {
  academics: { chromium: 1, webkit: 3, 'pixel-7': 4, 'iphone-14': 5 },
  attendance: { chromium: 7, webkit: 8, 'pixel-7': 9, 'iphone-14': 10 },
} satisfies Record<string, Record<string, number>>;

export function studentFor(journey: keyof typeof STUDENTS, project: string): string {
  const students: Partial<Record<string, number>> = STUDENTS[journey];
  const number = students[project];
  if (number === undefined) throw new Error(`No seeded student for the ${project} project.`);
  return `student${String(number)}@example.com`;
}

/** 14.3's fixed time, a Tuesday of Semester I: 9:00 in India. */
export const TEST_MORNING = new Date('2026-09-15T09:00:00+05:30');

/** Signs a seeded user in with email and password, and waits until sign-in has let them in. */
export async function signIn(page: Page, email: string): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(testUserPassword());
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).not.toHaveURL(/\/sign-in/u);
}

/** Signs a seeded student in who may have onboarded in an earlier test. Ends in the app. */
export async function signInOnboarded(page: Page, email: string): Promise<void> {
  await signIn(page, email);
  if (new URL(page.url()).pathname === '/onboarding') {
    await chooseSemesterOne(page);
    await finishOnboarding(page);
  }
}

/** Signs a new address up with email, as a new student would. Ends on /verify-email. */
export async function signUp(page: Page, email: string): Promise<void> {
  await standInTurnstile(page);
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Asha Rao');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(`Journey-${crypto.randomUUID()}`);
  await page.getByLabel("I'm 18 or older").check();
  await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/verify-email');
}

/** Onboarding's first two steps: the college, then MCA Semester I. Ends on the subjects step. */
export async function chooseSemesterOne(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { name: 'Your college' })).toBeVisible();
  await page.getByRole('radio', { name: /Tiruchirappalli/u }).check();
  await page.getByRole('button', { name: 'Continue' }).click();

  await expect(page.getByRole('heading', { name: 'Your programme and semester' })).toBeFocused();
  // The college has one programme, so it is named, not offered.
  await expect(page.getByText('Programme: Master of Computer Applications')).toBeVisible();
  await page.getByRole('radio', { name: 'Semester I July 2026 session' }).check();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeFocused();
}

/** Onboarding's last two steps from the subjects step: the subjects offered, no class group. */
export async function finishOnboarding(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Your class group' })).toBeFocused();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/app/u);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Home');
}
