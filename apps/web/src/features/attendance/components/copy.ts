import type {
  AttendanceTone,
  CourseOutlook,
  DayBlock,
  MarkStatus,
  StatusLine,
  SwipeDirection,
} from '@attendo/core';
import type { MarkError } from '../hooks/use-marking';

// The words of the Classes screen and of a subject's page (spec 8.4), resolved on the server from
// messages/en.json (4.7) and handed to the client parts. {name}, {day}, {target} and {count} stay
// in for them.

/** What both say of a subject and of its marks. */
export interface MarkingCopy {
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
  loading: string;
  stillLoading: string;
  errors: Record<MarkError, string>;
  /** A {message} that doesn't stand on its subject's card: "DSA: …". */
  about: string;
  retry: string;
  reportProblem: string;
}

export interface ClassesCopy extends MarkingCopy {
  title: string;
  /** The weekend's mascot line (5.5). */
  weekend: string;
  /** Why the day can't be marked (ATT-F-012). */
  blocked: Record<DayBlock, string>;
  /** Names the strip of days, and what screen readers hear with a day of it. */
  days: string;
  dayToday: string;
  dayMarked: string;
  /** Names the shown day's pill when pressing it goes back to today. */
  backToToday: string;
  chooseDate: string;
  noSubjects: { title: string; text: string; action: string };
  /** The switch between the two views, and its name for screen readers. */
  views: Record<'label' | 'list' | 'swipe', string>;
  swipe: {
    /** What a card says as it goes to each side. */
    stamps: Record<SwipeDirection, string>;
    /** Names the ×2 button, which marks a double class at once. */
    presentTwice: string;
    /** The card that is in front now, for screen readers. */
    next: string;
    /** Every subject of the day is marked (9.12). */
    allMarked: { title: string; text: string };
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
