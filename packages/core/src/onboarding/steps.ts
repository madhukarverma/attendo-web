// ONB-F-005: onboarding is resumable. Each step saves as the student continues, and the step to
// show is derived from what has been saved, so a reload (or another device) returns to the same
// step.

/** The progress indicator shows this many dots. */
export const ONBOARDING_STEP_COUNT = 4;

/** 1 Your college, 2 Your programme and semester, 3 Your subjects, 4 Your class group. */
export type OnboardingStep = 1 | 2 | 3 | 4;

export interface OnboardingProgress {
  institutionId: string | null;
  programmeId: string | null;
  termId: string | null;
  /** Live (not deleted, not archived) subjects in the chosen term. */
  subjectCount: number;
}

/** The step a student resumes at. */
export function onboardingStep({
  institutionId,
  programmeId,
  termId,
  subjectCount,
}: OnboardingProgress): OnboardingStep {
  if (institutionId === null) return 1;
  if (programmeId === null || termId === null) return 2;
  if (subjectCount < 1) return 3;
  return 4;
}
