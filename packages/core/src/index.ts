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
export { semesterMoveOffer, semesterMovePutOff } from './academics/semester-move';

export { selectableInstitutions, soleOptionId } from './onboarding/institutions';
export { availableSemesters, termForSemester } from './onboarding/terms';
export {
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_COLOR_COUNT,
  SUBJECT_NAME_MAX_LENGTH,
  buildSubjectDrafts,
  checkSubject,
  courseDrafts,
  coursesToAdd,
  nextColorIndex,
  subjectChoices,
} from './onboarding/subjects';
export type {
  BuildSubjectDraftsInput,
  BuildSubjectDraftsResult,
  CourseChoice,
  CourseDraftsInput,
  CourseGroup,
  CourseOption,
  CoursesToAddInput,
  CustomSubjectInput,
  ElectiveSlotChoice,
  SubjectChoices,
  SubjectChoicesInput,
  SubjectDetails,
  SubjectDraft,
  SubjectError,
  SubjectInput,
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

// Text as Postgres takes it: its length (char_length), for schemas that mirror a column's check,
// and what it can keep of it.
export { codePointLength } from './text';
export { cleanText } from './text/clean';

// Dates and times in the college's time zone (0.6), and the days the Classes screen offers (5.5).
export {
  addDays,
  FIRST_DATE,
  isIsoDate,
  isLocalTime,
  isoWeekday,
  isWeekend,
  LAST_DATE,
  localDate,
  localTime,
} from './dates/local';
export type { IsoDate, LocalTime } from './dates/local';
export { dayStripRange, daysOf } from './dates/day-strip';
export type { DayRange } from './dates/day-strip';

// Stage 2: attendance (spec 5.1).
export { overallPercent } from './attendance/summary';
export type {
  AttendanceRules,
  AttendanceSummary,
  Mark,
  MarkStatus,
  Sessions,
  SubjectTally,
} from './attendance/summary';
export { createSummaryMemo } from './attendance/memo';
export { attendanceTone, courseOutlook, displayPercent, statusLine } from './attendance/display';
export type {
  AttendanceTone,
  CourseOutlook,
  PercentDecimals,
  StatusLine,
} from './attendance/display';
export {
  canToggleDouble,
  dayBlock,
  markBlock,
  tapStatus,
  toggleDouble,
} from './attendance/marking';
export type { DayBlock, DayBlockInput, MarkBlock, MarkBlockInput } from './attendance/marking';
export { SWIPE_MARKS, swipeCommit, swipedBy, swipeKeyAction, swipeLean } from './attendance/swipe';
export type { SwipeDirection } from './attendance/swipe';
export { dropUndo, recordUndo, returnUndo } from './attendance/undo';
export type { UndoEntry, UndoHistory } from './attendance/undo';

// Stage 3: the timetable (spec 5.4, 8.5) and a day's classes (8.3, 8.4).
export type { Checked, FieldError } from './checked';
export {
  SLOT_ROOM_MAX_LENGTH,
  checkSlot,
  overlapping,
  slotsOfSubjects,
  slotsOn,
  weekdaysShown,
} from './timetable/slots';
export type { SlotDetails, SlotInput, SlotProblem, SlotTimes } from './timetable/slots';
export { countMarked, daySubjects, nextClass } from './timetable/day-classes';
export type { DaySubjects, NextClass } from './timetable/day-classes';

// The academic calendar (spec 5.5, 8.5). `dayPlan` is the one answer to "which classes today?".
export {
  EVENT_NOTE_MAX_LENGTH,
  EVENT_TITLE_MAX_LENGTH,
  PERSONAL_EVENT_KINDS,
  checkEvent,
  collegeEvents,
  eventsOn,
} from './calendar/events';
export type {
  CalendarEvent,
  CalendarKind,
  CollegeEventRecord,
  EventAudience,
  EventDetails,
  EventInput,
  EventProblem,
  PersonalEventKind,
} from './calendar/events';
export { dayOff, sessionDates } from './calendar/class-days';
export type { CollegeDays, DayOff, SessionDates } from './calendar/class-days';
export { dayPlan } from './calendar/day-plan';
export type { DayPlan, NoClasses, StudentDays } from './calendar/day-plan';
export { mascotLine } from './calendar/mascot-line';
export type { DayOf, MascotLine } from './calendar/mascot-line';
export { dayTint, kindsOn, monthWeeks } from './calendar/month';
export type { MonthDay } from './calendar/month';
export { upcomingExams } from './calendar/upcoming';
export type { UpcomingEvent } from './calendar/upcoming';

// Home (spec 8.3): the greeting and the nickname in it, the avatar's letter, and its cards' order.
export { greeting } from './home/greeting';
export type { Greeting } from './home/greeting';
export { initial, nickname } from './home/nickname';
export { cardsInOrder, moveCard, showCard } from './home/layout';
export type { CardLayout } from './home/layout';

// The mascots' moods (spec 9.7).
export { pentoseMood, phosphateMood } from './mascots/mood';
export type { Mood } from './mascots/mood';
