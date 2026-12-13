// The onboarding module's entry (4.5): the /onboarding screen and its loading view, and the
// steps, their copy, actions and lists that Settings › Academics reuses (ONB-F-006).
export { CollegeStep } from './components/college-step';
export { fill, type OnboardingCopy, type ShownCode } from './components/copy';
export { onboardingCopy } from './components/copy-server';
export { OnboardingLoading } from './components/onboarding-loading';
export { OnboardingScreen } from './components/onboarding-screen';
export { SemesterStep } from './components/semester-step';
export { StepError } from './components/step-error';
export { SubjectsStep } from './components/subjects-step';
export { StepHostContext, type StepHost, type StepResult } from './components/use-step';
export {
  countSubjects,
  loadSemesters,
  loadSubjectsData,
  type Choice,
  type SemesterChoice,
  type SubjectsData,
} from './queries';
export { changeCollegeAction, changeSemesterAction } from './server/actions';
