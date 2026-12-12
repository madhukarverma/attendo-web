import 'server-only';
import type { Database } from '@attendo/db';
import type { SupabaseClient } from '@supabase/supabase-js';
import { welcomePath } from '../../../lib/routing/welcome';

// The onboarding steps' server side (spec 8.2, D4). Steps 1 and 2 save to the profile through
// set_academic_context, which checks each choice against the pack (SEC-S-004); the finish calls
// complete_onboarding, which needs a term and a subject in it. Step 3 saves subjects on the
// device and pushes them through the sync engine (subject-store.ts), not here.

type OnboardingCode = 'SYS-500' | 'SYS-900';

export type OnboardingResult =
  { ok: true; redirectTo?: string } | { ok: false; code: OnboardingCode };

export interface OnboardingDeps {
  /** The server client acting as the student. */
  supabase: SupabaseClient<Database>;
  /** A caught error, with its code (SEC-S-024 scrubs it). */
  report(error: unknown, code: string): void;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The named fields of a form, each a UUID, or null for anything else. */
function readIds<K extends string>(input: unknown, keys: readonly K[]): Record<K, string> | null {
  if (typeof input !== 'object' || input === null) return null;
  const record = input as Record<string, unknown>;
  const out = {} as Record<K, string>;
  for (const key of keys) {
    const value = record[key];
    if (typeof value !== 'string' || !UUID.test(value)) return null;
    out[key] = value;
  }
  return out;
}

/** 42501: the session ended. 22023: a choice that no longer fits (the step reloads its lists). */
function answer(
  error: { code?: string } | null,
  deps: OnboardingDeps,
  done: OnboardingResult,
): OnboardingResult {
  if (error === null) return done;
  if (error.code === '42501') return { ok: true, redirectTo: '/sign-in?next=%2Fonboarding' };
  if (error.code === '22023') return { ok: false, code: 'SYS-900' };
  deps.report(error, 'SYS-500');
  return { ok: false, code: 'SYS-500' };
}

/** ONB-F-001: step 1 saves the college alone, which clears a programme and term saved before. */
export async function chooseCollege(
  input: unknown,
  deps: OnboardingDeps,
): Promise<OnboardingResult> {
  const ids = readIds(input, ['institutionId']);
  if (ids === null) return { ok: false, code: 'SYS-900' };
  const { error } = await deps.supabase.rpc('set_academic_context', {
    p_institution_id: ids.institutionId,
  });
  return answer(error, deps, { ok: true });
}

/** ONB-F-002: step 2 saves the programme and the term picked for the semester. */
export async function chooseSemester(
  input: unknown,
  deps: OnboardingDeps,
): Promise<OnboardingResult> {
  const ids = readIds(input, ['institutionId', 'programmeId', 'termId']);
  if (ids === null) return { ok: false, code: 'SYS-900' };
  const { error } = await deps.supabase.rpc('set_academic_context', {
    p_institution_id: ids.institutionId,
    p_programme_id: ids.programmeId,
    p_term_id: ids.termId,
  });
  return answer(error, deps, { ok: true });
}

/** The finish: sets onboarded_at and opens Home with the one-time welcome card (8.2). */
export async function finishOnboarding(deps: OnboardingDeps): Promise<OnboardingResult> {
  const { error } = await deps.supabase.rpc('complete_onboarding');
  return answer(error, deps, { ok: true, redirectTo: welcomePath() });
}
