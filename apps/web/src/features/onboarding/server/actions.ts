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

// The onboarding server actions (spec 8.2). Each re-checks who is calling through the student's
// own session (SEC-S-004); the database functions check every choice.

async function deps(): Promise<OnboardingDeps> {
  return { supabase: await createSupabaseServerClient(), report: reportError };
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
