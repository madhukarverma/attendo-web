import type { MascotLine, NoClasses } from '@attendo/core';
import type { DayTint } from '@attendo/ui/components/day-kind';
import type { DeviceCopy } from '../../../lib/device-copy';
import type { SheetCopy } from '../../../lib/form-sheet/copy';

// The calendar module's words, resolved on the server from messages/en.json (4.7) and handed to the
// client parts. Each screen or card has an interface of its own here, and a function in
// copy-server.ts.

/**
 * The lines of 5.5, with {title}, {day}, {of} and {count} in them: `examDay` and `eventDay` for one
 * of several days, `tomorrow` for what comes next on the next day.
 */
export type MascotLineCopy = Record<
  MascotLine['line'] | 'examDay' | 'eventDay' | 'tomorrow',
  string
>;

/**
 * Why today has no classes, where a screen says how many there are (Stage 3 clarifications d and e),
 * with {title} for the holiday's. Without a timetable each says something else, or nothing.
 */
export type NoClassesCopy = Record<Exclude<NoClasses['why'], 'noTimetable'>, string>;

/** The word for each kind of day (5.5), beside its colour and its mark (9.2). */
export type KindsCopy = Record<DayTint, string>;

/** What Home's two cards of this module have in common (8.3). */
export interface HomeCardCopy extends DeviceCopy {
  title: string;
  /** The link to the page that has all of it. */
  open: string;
}

/** Home's "Next class", with {name}, {room}, {start} and {end} in its lines. */
export interface NextClassCopy extends HomeCardCopy {
  now: string;
  next: string;
  /** For a class without a room. */
  nowNoRoom: string;
  nextNoRoom: string;
  /** After the day's last class. */
  over: string;
  noClasses: NoClassesCopy;
  /** Without a timetable (9.12); `action` takes the place of `open`. */
  empty: Record<'text' | 'action', string>;
}

/** Home's "Exams". */
export interface ExamsCopy extends HomeCardCopy {
  /** With nothing in the next 14 days. */
  none: string;
  kinds: KindsCopy;
  today: string;
  /** It began on an earlier day. */
  running: string;
  tomorrow: string;
  /** With {count}, from 2 on. */
  inDays: string;
  /** From {start} to {end}. */
  days: string;
}

/** The month (CAL-F-001). */
interface MonthCopy {
  previous: string;
  next: string;
  /** Goes back to today. */
  today: string;
  /** A day for a screen reader, with {day} and {events}: each of those is an `event`. */
  day: string;
  /** With {title} and {kind}. */
  event: string;
  legend: string;
}

/** A day's agenda (CAL-F-001). */
export interface AgendaCopy {
  /** With {day}. */
  today: string;
  classes: string;
  noTimetable: string;
  addClasses: string;
  /** Of any day, so without "today". */
  noClasses: NoClassesCopy;
  events: string;
  noEvents: string;
  /** Whose an event is. */
  official: string;
  personal: string;
  /** Two times or two days, with {start} and {end}. */
  range: string;
  edit: string;
  /** With {title}. */
  editNamed: string;
  mark: string;
}

/** An event's form (CAL-F-002). */
export interface EventFormCopy {
  title: string;
  kind: string;
  startsOn: string;
  endsOn: string;
  note: string;
  /** What a holiday of one's own does. */
  holidayNote: string;
  delete: string;
  problems: Record<
    'noTitle' | 'longTitle' | 'noDate' | 'dateRange' | 'longNote' | 'CAL-411',
    string
  >;
}

/** What is said of the student's own events, with {title}. */
export interface EventsCopy {
  add: string;
  addTitle: string;
  editTitle: string;
  added: string;
  saved: string;
  deleted: string;
  deletedElsewhere: string;
  undo: string;
}

/** The calendar's page. */
export interface CalendarCopy extends SheetCopy {
  title: string;
  noCollege: { title: string; text: string; action: string };
  month: MonthCopy;
  kinds: KindsCopy;
  agenda: AgendaCopy;
  events: EventsCopy;
  form: EventFormCopy;
}
