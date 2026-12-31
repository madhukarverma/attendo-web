// The calendar module's entry (4.5): what the student's days hold (spec 5.4, 5.5), put together from
// their timetable, their own events and the college's calendar; and the line that says so of today
// (HOME-F-003); Home's two cards of them (HOME-F-002); and the calendar's page (CAL-F-001). All of
// them ask here which classes a day has.
export { CalendarScreen } from './components/calendar-screen';
export type { NoClassesCopy } from './components/copy';
export { noClassesCopy } from './components/copy-server';
export { ExamsCard, NextClassCard } from './components/home-cards';
export { MascotLine } from './components/mascot-line';
export { noClassesText } from './components/no-classes';
export { useDaysSoFar, useStudentDays, type StudentCalendar } from './hooks/use-student-days';
