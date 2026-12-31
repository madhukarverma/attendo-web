// The calendar module's entry (4.5): what the student's days hold (spec 5.4, 5.5), put together from
// their timetable, their own events and the college's calendar; and the line that says so of today
// (HOME-F-003); and Home's two cards of them (HOME-F-002). Classes, Home and the calendar's page all ask here which classes a day has.
export type { NoClassesCopy } from './components/copy';
export { noClassesCopy } from './components/copy-server';
export { ExamsCard, NextClassCard } from './components/home-cards';
export { MascotLine } from './components/mascot-line';
export { noClassesText } from './components/no-classes';
export { useDaysSoFar, useStudentDays, type StudentCalendar } from './hooks/use-student-days';
