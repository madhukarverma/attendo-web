'use server';
import type { Route } from 'next';
import { redirect } from 'next/navigation';
import { reportError } from '../../../lib/sentry/report';
import { createSupabaseServerClient } from '../../../lib/supabase/server';
import {
  chooseCollege,
  chooseSemester,
  finishOnboarding,
  type OnboardingDeps,
  type OnboardingResult,
} from './steps';

// The onboarding server actions (spec 8.2), and the same steps for Settings › Academics
// (ONB-F-006), where a session that ended comes back to the settings page after sign-in. Each
// re-checks who is calling through the student's own session (SEC-S-004); the database functions
// check every choice.

const SETTINGS_SIGN_IN = '/sign-in?next=%2Fapp%2Fsettings%2Facademics';

async function deps(signInPath?: string): Promise<OnboardingDeps> {
  return { supabase: await createSupabaseServerClient(), report: reportError, signInPath };
}

function finish(result: OnboardingResult): OnboardingResult {
  // Only fixed same-site paths reach here, so the cast is sound.
  if (result.ok && result.redirectTo) redirect(result.redirectTo as Route);
  return result;
}

export async function chooseCollegeAction(input: unknown): Promise<OnboardingResult> {
  return finish(await chooseCollege(input, await deps()));
}

export async function chooseSemesterAction(input: unknown): Promise<OnboardingResult> {
  return finish(await chooseSemester(input, await deps()));
}

export async function finishOnboardingAction(): Promise<OnboardingResult> {
  return finish(await finishOnboarding(await deps()));
}

/** ONB-F-006: Settings › Academics changes the college (which clears the programme and term). */
export async function changeCollegeAction(input: unknown): Promise<OnboardingResult> {
  return finish(await chooseCollege(input, await deps(SETTINGS_SIGN_IN)));
}

/** ONB-F-006: Settings › Academics changes the programme and semester (the term). */
export async function changeSemesterAction(input: unknown): Promise<OnboardingResult> {
  return finish(await chooseSemester(input, await deps(SETTINGS_SIGN_IN)));
}
