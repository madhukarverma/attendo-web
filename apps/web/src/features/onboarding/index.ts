// The onboarding module's entry (4.5): the /onboarding screen and its loading view, and the
// steps, their copy, actions, lists and subject rows that Settings › Academics reuses (ONB-F-006).
export { CollegeStep } from './components/college-step';
export type { OnboardingCopy } from './components/copy';
export { onboardingCopy } from './components/copy-server';
export { CourseRow } from './components/course-row';
export { OnboardingLoading } from './components/onboarding-loading';
export { OnboardingScreen } from './components/onboarding-screen';
export { SemesterStep } from './components/semester-step';
export { SubjectsStep } from './components/subjects-step';
export { StepHostContext, type StepHost, type StepResult } from './components/use-step';
export { loadCourses } from './courses';
export {
  countSubjects,
  loadSemesters,
  loadSubjectsData,
  type Choice,
  type SemesterChoice,
  type SubjectsData,
} from './queries';
export { changeCollegeAction, changeSemesterAction } from './server/actions';
export { subjectColumns, subjectIdentity, subjectRow } from './subject-row';
export { loadTerms, type Term } from './terms';
