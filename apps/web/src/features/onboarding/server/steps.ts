import 'server-only';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import { welcomePath } from '../../../lib/routing/welcome';
import { collegeSchema, semesterSchema } from '../schemas';

// The onboarding steps' server side (spec 8.2, D4). Steps 1 and 2 save to the profile through
// set_academic_context, which checks each choice against the pack (SEC-S-004); the finish calls
// complete_onboarding, which needs a term and a subject in it. Step 3 saves subjects on the
// device and pushes them through the sync engine (subject-store.ts), not here. Settings ›
// Academics changes the same choices with the same steps (ONB-F-006).

type OnboardingCode = 'SYS-500' | 'SYS-900';

export type OnboardingResult =
  { ok: true; redirectTo?: string } | { ok: false; code: OnboardingCode };

export interface OnboardingDeps {
  /** The server client acting as the student. */
  supabase: SupabaseClient<Database>;
  /** A caught error, with its code (SEC-S-024 scrubs it). */
  report(error: unknown, code: string): void;
  /** Where a session that ended goes: sign-in, then back to this page. Onboarding by default. */
  signInPath?: string;
}

const ONBOARDING_SIGN_IN = '/sign-in?next=%2Fonboarding';

/**
 * 42501: the session ended. 22023: a choice that no longer fits the pack (a programme or term
 * withdrawn since the page loaded); SYS-900 says to reload, which shows the lists as they are.
 */
function answer(
  error: { code?: string } | null,
  deps: OnboardingDeps,
  done: OnboardingResult,
): OnboardingResult {
  if (error === null) return done;
  if (error.code === '42501') {
    return { ok: true, redirectTo: deps.signInPath ?? ONBOARDING_SIGN_IN };
  }
  if (error.code === '22023') return { ok: false, code: 'SYS-900' };
  deps.report(error, 'SYS-500');
  return { ok: false, code: 'SYS-500' };
}

/** ONB-F-001: step 1 saves the college alone, which clears a programme and term saved before. */
export async function chooseCollege(
  input: unknown,
  deps: OnboardingDeps,
): Promise<OnboardingResult> {
  const parsed = collegeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'SYS-900' };
  const { error } = await deps.supabase.rpc('set_academic_context', {
    p_institution_id: parsed.data.institutionId,
  });
  return answer(error, deps, { ok: true });
}

/** ONB-F-002: step 2 saves the programme and the term picked for the semester. */
export async function chooseSemester(
  input: unknown,
  deps: OnboardingDeps,
): Promise<OnboardingResult> {
  const parsed = semesterSchema.safeParse(input);
  if (!parsed.success) return { ok: false, code: 'SYS-900' };
  const { error } = await deps.supabase.rpc('set_academic_context', {
    p_institution_id: parsed.data.institutionId,
    p_programme_id: parsed.data.programmeId,
    p_term_id: parsed.data.termId,
  });
  return answer(error, deps, { ok: true });
}

/** The finish: sets onboarded_at and opens Home with the one-time welcome card (8.2). */
export async function finishOnboarding(deps: OnboardingDeps): Promise<OnboardingResult> {
  const { error } = await deps.supabase.rpc('complete_onboarding');
  return answer(error, deps, { ok: true, redirectTo: welcomePath() });
}
