// Public API of @attendo/core: pure domain rules (spec section 5). No React, no I/O.
// Stage 0 TG6 adds clock.ts and ids.ts.
export type {
  CourseRecord,
  CourseType,
  ElectiveSlotRecord,
  InstitutionRecord,
  PackStatus,
  SubjectType,
  TermRecord,
} from './academics/types.ts';
export { isLab, shortName } from './academics/short-name.ts';
export type { ShortNameInput } from './academics/short-name.ts';

export { selectableInstitutions, soleOptionId } from './onboarding/institutions.ts';
export { availableSemesters, termForSemester } from './onboarding/terms.ts';
export {
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_COLOR_COUNT,
  SUBJECT_NAME_MAX_LENGTH,
  buildSubjectDrafts,
  subjectChoices,
} from './onboarding/subjects.ts';
export type {
  BuildSubjectDraftsInput,
  BuildSubjectDraftsResult,
  CourseChoice,
  CustomSubjectInput,
  ElectiveOption,
  ElectiveSlotChoice,
  SubjectChoices,
  SubjectChoicesInput,
  SubjectDraft,
  SubjectError,
  SubjectProblem,
  SubjectSelection,
} from './onboarding/subjects.ts';
export { ONBOARDING_STEP_COUNT, onboardingStep } from './onboarding/steps.ts';
export type { OnboardingProgress, OnboardingStep } from './onboarding/steps.ts';

export {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  checkPassword,
  passwordStrength,
} from './auth/password.ts';
export type { PasswordProblem, PasswordStrength } from './auth/password.ts';
export {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  checkDisplayName,
  normaliseDisplayName,
} from './auth/display-name.ts';
export type { DisplayNameProblem } from './auth/display-name.ts';
