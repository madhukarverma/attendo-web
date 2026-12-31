import { expect, type Locator, type Page } from '@playwright/test';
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

/** The session of the student who has marked a week, saved by speed.spec.ts for Lighthouse. */
export const MARKED_WEEK = path.join(import.meta.dirname, '.auth', 'marked-week.json');

/** The password the users were seeded with, from the same TEST_USER_PASSWORD as the script. */
export function testUserPassword(): string {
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
  'marking offline': { chromium: 11, webkit: 12, 'pixel-7': 13, 'iphone-14': 14 },
  offline: { chromium: 15, webkit: 16, 'pixel-7': 17, 'iphone-14': 18 },
  speed: { 'pixel-7': 19 },
  'semester move': { chromium: 20, webkit: 21, 'pixel-7': 22, 'iphone-14': 23 },
  // The rest of Stage 3's, whose files run side by side too.
  timetable: { chromium: 24, webkit: 25, 'pixel-7': 26, 'iphone-14': 27 },
  calendar: { chromium: 28, webkit: 29, 'pixel-7': 30, 'iphone-14': 31 },
  'calendar feed': { chromium: 32, webkit: 33, 'pixel-7': 34, 'iphone-14': 35 },
} satisfies Record<string, Record<string, number>>;

export function studentFor(journey: keyof typeof STUDENTS, project: string): string {
  const students: Partial<Record<string, number>> = STUDENTS[journey];
  const number = students[project];
  if (number === undefined) throw new Error(`No seeded student for the ${project} project.`);
  return `student${String(number)}@example.com`;
}

/** 14.3's fixed time, a Tuesday of Semester I: 9:00 in India. */
export const TEST_MORNING = new Date('2026-09-15T09:00:00+05:30');

/** Fills the sign-in form and sends it. */
export async function sendSignIn(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

/** Signs a seeded user in with email and password, and waits until sign-in has let them in. */
export async function signIn(page: Page, email: string): Promise<void> {
  await sendSignIn(page, email, testUserPassword());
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

/** A password no one else has, as a new student's would be. */
export function newPassword(): string {
  return `Journey-${crypto.randomUUID()}`;
}

/** Fills the sign-up form and sends it. */
export async function sendSignUp(page: Page, email: string, password: string): Promise<void> {
  await standInTurnstile(page);
  await page.goto('/sign-up');
  await page.getByLabel('Your name').fill('Asha Rao');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByLabel("I'm 18 or older").check();
  await page.getByRole('checkbox', { name: /I accept the terms/u }).check();
  await page.getByRole('button', { name: 'Create account' }).click();
}

/** Signs a new address up with email, as a new student would. Ends on /verify-email. */
export async function signUp(page: Page, email: string, password = newPassword()): Promise<void> {
  await sendSignUp(page, email, password);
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

/** Home, once it knows the student (HOME-F-001): "Good morning, Asha". */
export async function atHome(page: Page): Promise<void> {
  const greeting = /^(?:Good (?:morning|afternoon|evening)|Hi), \S/u;
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(greeting);
}

/** On Classes, the card of the subject with this short name (8.4). */
export function card(page: Page, shortName: string): Locator {
  return page
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { level: 2, name: shortName, exact: true }) });
}

/** The button on a subject's card that marks the day. */
export function mark(
  page: Page,
  shortName: string,
  status: 'Present' | 'Absent' | 'No class',
): Locator {
  return card(page, shortName).getByRole('button', { name: status });
}

/** Onboarding's last two steps from the subjects step: the subjects offered, no class group. */
export async function finishOnboarding(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Your class group' })).toBeFocused();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page).toHaveURL(/\/app/u);
  await atHome(page);
}
