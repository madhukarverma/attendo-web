import type {
  AttendanceTone,
  CourseOutlook,
  DayBlock,
  MarkStatus,
  StatusLine,
  SwipeDirection,
} from '@attendo/core';
import type { NoSubjectsCopy } from '../../academics';
import type { NoClassesCopy } from '../../calendar';
import type { MarkError } from '../hooks/use-marking';

// The words of the Classes screen and of a subject's page (spec 8.4), and of Home's attendance card
// (8.3), resolved on the server from messages/en.json (4.7) and handed to the client parts. {name},
// {day}, {target} and {count} stay in for them.

/** While what a screen shows isn't there yet, and when it can't be shown (9.12). */
export interface StateCopy {
  loading: string;
  stillLoading: string;
  errors: Record<MarkError, string>;
  /** A {message} that doesn't stand on its subject's card: "DSA: …". */
  about: string;
  retry: string;
  reportProblem: string;
}

/** What both screens say of a subject and of its marks. */
export interface MarkingCopy extends StateCopy {
  statuses: Record<MarkStatus, string>;
  /** Names a subject's three buttons, and its ×2, for screen readers. */
  marksOf: string;
  double: string;
  doubleOf: string;
  tones: Record<AttendanceTone, string>;
  lines: Record<StatusLine['kind'], string>;
  /** What a mark did to a subject's numbers: in Swipe mode, and for screen readers. */
  numbersOf: string;
  /** The same after an undo, which may change no number. */
  undone: string;
  /** A mark in words: "Marked DSA present", with " ×2" for {marked} twice. */
  marked: Record<MarkStatus | 'twice' | 'cleared' | 'undo', string>;
}

/** Home's card. */
export interface OverviewCopy extends StateCopy {
  title: string;
  /** Stands for the percent until it is known. */
  noPercent: string;
  noSubjects: NoSubjectsCopy;
  /** Before the first class held. */
  notBegun: string;
  allOnTrack: string;
  oneOnTrack: string;
  /** Below the {target} they share, or each below its own (Stage 2 D6). */
  below: string;
  oneBelow: string;
  belowOwn: string;
  oneBelowOwn: string;
  /** Today's {count} classes, {marked} of them marked; or why there are none. */
  classesToday: string;
  oneClassToday: string;
  noClasses: NoClassesCopy;
  lecturesLeft: string;
  oneLectureLeft: string;
  lecturesOver: string;
}

export interface ClassesCopy extends MarkingCopy {
  title: string;
  /** Why the day can't be marked (ATT-F-012). */
  blocked: Record<DayBlock, string>;
  /** Names the strip of days, and what screen readers hear with a day of it. */
  days: string;
  dayToday: string;
  dayMarked: string;
  /** With {events}, the titles of what is on it. */
  dayEvents: string;
  /** Names the shown day's pill when pressing it goes back to today. */
  backToToday: string;
  chooseDate: string;
  /** When a class is, from {start} to {end}. */
  timeRange: string;
  /** Opens the {count} subjects that today's timetable, or another day's, doesn't have. */
  folded: Record<'today' | 'otherDay', string>;
  noSubjects: NoSubjectsCopy;
  /** The switch between the two views, and its name for screen readers. */
  views: Record<'label' | 'list' | 'swipe', string>;
  swipe: {
    /** What a card says as it goes to each side. */
    stamps: Record<SwipeDirection, string>;
    /** Names the ×2 button, which marks a double class at once. */
    presentTwice: string;
    /** The card that is in front now, for screen readers. */
    next: string;
    /** Every subject is marked for the day (9.12), or every class on its timetable. */
    allMarked: Record<'title' | 'text' | 'classes', string>;
  };
}

export interface SubjectCopy extends MarkingCopy {
  /** The page's title until the subject is known. */
  title: string;
  /** The way back. */
  classes: string;
  notFound: { title: string; text: string; action: string };
  archived: string;
  /** The names of the numbers (8.4). */
  counts: Record<'present' | 'absent' | 'held' | 'target', string>;
  /** The outlook (5.1), with sentences of their own for one lecture left ("last") and for none. */
  outlook: Record<CourseOutlook['kind'] | OutlookEnd, string>;
  history: {
    title: string;
    none: string;
    /** A day whose mark was just cleared. */
    notMarked: string;
    more: string;
  };
}

type OutlookEnd = 'canMissLast' | 'dontMissLast' | 'lastEndsAt' | 'over' | 'overAt';
