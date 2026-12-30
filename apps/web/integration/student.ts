import type { SubjectRow } from '@attendo/db';
import { expect } from 'vitest';
import { CONFIRM_MAIL, mailedLink } from '../e2e/mailpit';
import { signInAction, signUpAction } from '../src/features/auth/server/actions';
import {
  chooseCollegeAction,
  chooseSemesterAction,
  finishOnboardingAction,
} from '../src/features/onboarding/server/actions';
import { Browser } from './browser';
import { openDevice, subject, syncAll } from './device';

// Students made as real ones are: they sign up with email, open the link in the mail and onboard.
// Every test makes its own, so tests share nothing, run side by side, and run again on the same
// stack.

/** The college pack's IDs, the same on every stack (supabase/seed). */
export const NITT = '2eea8ec7-23f8-562b-8bbc-c02c3ef90622';
export const MCA = '189ae5ab-e90a-5a3c-b316-932e0d4815aa';
export const SEMESTER_1 = '888eb76f-da8c-5b95-83cf-b1391fa19be2';
export const SEMESTER_2 = '727f6b51-d099-5b1b-881e-be4f775bb92e';

export interface Student {
  email: string;
  password: string;
}

export function newAccount(): Student {
  return {
    email: `integration-${crypto.randomUUID()}@example.com`,
    password: `Integration-${crypto.randomUUID()}`,
  };
}

/** Sends the sign-up form: where it leads, or what it says. */
export function signUp(browser: Browser, { email, password }: Student) {
  return browser.send(() =>
    signUpAction({
      email,
      password,
      displayName: 'Asha Rao',
      ageConfirmed: true,
      termsAccepted: true,
      turnstileToken: 'passed',
    }),
  );
}

/** Sends the sign-in form: where it leads, or what it says. */
export function signIn(browser: Browser, { email, password }: Student) {
  return browser.send(() => signInAction({ email, password }));
}

/** A browser that this student signs in on. */
export async function signedIn(student: Student): Promise<Browser> {
  const browser = new Browser();
  await signIn(browser, student);
  return browser;
}

/** A student who has confirmed their email and has onboarding before them, with their browser. */
export async function newStudent() {
  const student = newAccount();
  const browser = new Browser();
  expect(await signUp(browser, student)).toBe('/verify-email');
  const link = await mailedLink(student.email, CONFIRM_MAIL);
  expect(await browser.follow(link)).toBe('/onboarding');
  return { ...student, browser };
}

/** Onboarding's first two steps: NIT Trichy, MCA, Semester I. */
export async function chooseSemesterOne(browser: Browser): Promise<void> {
  await browser.send(() => chooseCollegeAction({ institutionId: NITT }));
  await browser.send(() =>
    chooseSemesterAction({ institutionId: NITT, programmeId: MCA, termId: SEMESTER_1 }),
  );
}

/** A student in Semester I with one subject for each name, their browser, and a device. */
export async function onboardedStudent(...names: [string, ...string[]]) {
  const student = await newStudent();
  await chooseSemesterOne(student.browser);
  const device = await openDevice(student);
  const subjects: SubjectRow[] = [];
  for (const name of names) {
    const chosen = subject(device, name, { term_id: SEMESTER_1 });
    subjects.push(await device.engine.save('subjects', chosen));
  }
  await syncAll(device);
  expect(await student.browser.send(finishOnboardingAction)).toBe('/app?welcome=1');
  return { ...student, device, subjects };
}
