// The public entry of @attendo/core (spec 4.2): pure domain logic, no React, no I/O.
export { fixedClock, systemClock, TEST_NOW, type Clock } from './clock';
export {
  attendanceMarkId,
  habitCheckinId,
  ID_NAMESPACE,
  newId,
  syllabusProgressId,
  userPreferencesId,
} from './ids';

// Stage 1: college pack types, onboarding, auth rules (spec 5.5, 8.1, 8.2).
export type {
  CourseRecord,
  CourseType,
  ElectiveSlotRecord,
  InstitutionRecord,
  PackStatus,
  SubjectType,
  TermRecord,
} from './academics/types';
export { isLab, shortName } from './academics/short-name';
export type { ShortNameInput } from './academics/short-name';

export { selectableInstitutions, soleOptionId } from './onboarding/institutions';
export { availableSemesters, termForSemester } from './onboarding/terms';
export {
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_COLOR_COUNT,
  SUBJECT_NAME_MAX_LENGTH,
  buildSubjectDrafts,
  checkSubject,
  nextColorIndex,
  subjectChoices,
} from './onboarding/subjects';
export type {
  BuildSubjectDraftsInput,
  BuildSubjectDraftsResult,
  CheckSubjectResult,
  CourseChoice,
  CustomSubjectInput,
  ElectiveOption,
  ElectiveSlotChoice,
  SubjectChoices,
  SubjectChoicesInput,
  SubjectDraft,
  SubjectError,
  SubjectFields,
  SubjectProblem,
  SubjectSelection,
} from './onboarding/subjects';
export { ONBOARDING_STEP_COUNT, onboardingStep } from './onboarding/steps';
export type { OnboardingProgress, OnboardingStep } from './onboarding/steps';

export {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  checkPassword,
  passwordStrength,
} from './auth/password';
export type { PasswordProblem, PasswordStrength } from './auth/password';
export {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  checkDisplayName,
  normaliseDisplayName,
} from './auth/display-name';
export type { DisplayNameProblem } from './auth/display-name';

// Lengths as Postgres counts them (char_length), for schemas that mirror a column's check.
export { codePointLength } from './text';
