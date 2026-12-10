// @attendo/core: pure domain logic (spec section 5). No React, no I/O (spec 4.5).
// Stage 0 TG6 adds the Clock and the IDs here; Stage 2 adds the attendance rules below.

export { addDays, isIsoDate, localDate, wallClock, type IsoDate } from './dates/local';

export {
  EPSILON,
  attendancePercent,
  classesCanSkip,
  classesNeeded,
  isOnTrack,
  overallPercent,
  summarize,
  tally,
  type AttendanceRules,
  type AttendanceSummary,
  type MarkInput,
  type MarkStatus,
  type Sessions,
  type SubjectTally,
  type Tally,
} from './attendance/summary';
export {
  attendanceTone,
  courseOutlook,
  displayPercent,
  statusLine,
  type AttendanceTone,
  type CourseOutlook,
  type PercentPrecision,
  type StatusLine,
} from './attendance/display';
export {
  canToggleDouble,
  markBlock,
  sameMark,
  tapStatus,
  toggleDouble,
  type Mark,
  type MarkBlock,
  type MarkValue,
  type MarkableInput,
} from './attendance/marking';
export {
  UNDO_LIMIT,
  emptyUndoHistory,
  recordUndo,
  takeUndo,
  type UndoEntry,
  type UndoHistory,
} from './attendance/undo';
export {
  SWIPE_RULES,
  markForSwipe,
  swipeCommit,
  swipeKeyAction,
  swipePreview,
  type SwipeDirection,
  type SwipeGesture,
  type SwipeKey,
  type SwipeKeyAction,
} from './attendance/swipe';
export { createVersionedMemo, type VersionedMemo } from './attendance/memo';

export { isLab, shortName, type ShortNameInput } from './academics/short-name';
export { nickname } from './settings/nickname';
export { greeting, greetingForHour, type Greeting } from './home/greeting';
export { pentoseMood, phosphateMood, type Mood } from './mascots/mood';
