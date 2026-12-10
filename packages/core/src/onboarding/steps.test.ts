import { describe, expect, test } from 'vitest';
import { ONBOARDING_STEP_COUNT, onboardingStep } from './steps.ts';

const done = {
  institutionId: 'inst-nitt',
  programmeId: 'prog-mca',
  termId: 'term-2026-07-1',
  subjectCount: 7,
};

describe('onboardingStep', () => {
  test('ONB-F-005 there are 4 steps', () => {
    expect(ONBOARDING_STEP_COUNT).toBe(4);
  });

  test('ONB-F-005 starts at "Your college" with nothing saved', () => {
    expect(
      onboardingStep({ institutionId: null, programmeId: null, termId: null, subjectCount: 0 }),
    ).toBe(1);
  });

  test('ONB-F-005 resumes at "Your programme and semester" until both are saved', () => {
    expect(onboardingStep({ ...done, programmeId: null, termId: null, subjectCount: 0 })).toBe(2);
    expect(onboardingStep({ ...done, termId: null, subjectCount: 0 })).toBe(2);
    expect(onboardingStep({ ...done, programmeId: null })).toBe(2);
  });

  test('ONB-F-005 resumes at "Your subjects" until a subject exists in the term', () => {
    expect(onboardingStep({ ...done, subjectCount: 0 })).toBe(3);
  });

  test('ONB-F-005 resumes at "Your class group" once subjects are saved', () => {
    expect(onboardingStep(done)).toBe(4);
    expect(onboardingStep({ ...done, subjectCount: 1 })).toBe(4);
  });
});
