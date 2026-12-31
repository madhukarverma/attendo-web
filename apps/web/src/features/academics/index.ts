// The academics module's entry (4.5): Settings › Academics (spec 8.12, ONB-F-006), the college,
// programme and term chosen in onboarding, and the term's subjects; and, for the app's screens,
// the student with their term and college as shared data (4.6), what adds a subject on Classes, what
// changes one on its own page (8.4), and what stands in for a screen without subjects (9.12).
export { AcademicsLoading } from './components/academics-loading';
export { AcademicsScreen, AcademicsView } from './components/academics-screen';
export { AddSubject, type AddSubjectProps } from './components/add-subject';
export type { NoSubjectsCopy, SubjectsCopy } from './components/copy';
export { noSubjectsCopy, subjectsCopy } from './components/copy-server';
export { NoSubjects } from './components/no-subjects';
export { SubjectActions } from './components/subject-actions';
export { SemesterMoveCard } from './components/semester-move-card';
export { useAskAgain, useStudent } from './hooks/use-student';
export type { AcademicsData } from './queries';
export type { SubjectRow } from './subject-store';
