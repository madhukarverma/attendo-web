// The events of the academic calendar: the college's, and the student's own (spec 5.5, CAL-F-001,
// CAL-F-002). A class group's come with Stage 4.
import type { PackStatus } from '../academics/types';
import type { Checked, FieldError } from '../checked';
import { FIRST_DATE, isIsoDate, LAST_DATE, type IsoDate } from '../dates/local';
import { codePointLength } from '../text';
import { cleanText } from '../text/clean';

/** `calendar_kind`. */
export type CalendarKind =
  'classes_start' | 'classes_end' | 'holiday' | 'exam' | 'deadline' | 'event';

/** Which kind says most about a day (5.5): the lowest. */
const PRIORITY: Record<CalendarKind, number> = {
  holiday: 0,
  exam: 1,
  classes_start: 2,
  classes_end: 2,
  event: 3,
  deadline: 4,
};

/** A day or several, both ends included. */
export interface CalendarEvent {
  kind: CalendarKind;
  title: string;
  startsOn: IsoDate;
  endsOn: IsoDate;
  /** `official`: the college's. */
  source: 'official' | 'personal';
}

/** A row of the college's calendar, `calendar_events` (6.2). */
export interface CollegeEventRecord extends Omit<CalendarEvent, 'source'> {
  institutionId: string;
  /** Null for every programme. */
  programmeId: string | null;
  /** Null for every session. */
  session: string | null;
  /** Null for every semester of the session. */
  semesters: readonly number[] | null;
  status: PackStatus;
}

export interface EventAudience {
  institutionId: string;
  programmeId: string;
  /** The current term's, like its semester. */
  session: string;
  semester: number;
}

/**
 * 5.5: the published events of the student's college that are for them. The database hides drafts
 * and other colleges' events from students, but not from a maintainer, who may be one too.
 */
export function collegeEvents<E extends CollegeEventRecord>(
  records: readonly E[],
  { institutionId, programmeId, session, semester }: EventAudience,
): (E & { source: 'official' })[] {
  return records
    .filter(
      (event) =>
        event.status === 'published' &&
        event.institutionId === institutionId &&
        (event.programmeId ?? programmeId) === programmeId &&
        (event.session ?? session) === session &&
        (event.semesters?.includes(semester) ?? true),
    )
    .map((event) => ({ ...event, source: 'official' }));
}

/** By 5.5's priority, then the earlier start, the shorter event and the title (clarification h). */
function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  return (
    PRIORITY[a.kind] - PRIORITY[b.kind] ||
    a.startsOn.localeCompare(b.startsOn, 'en') ||
    a.endsOn.localeCompare(b.endsOn, 'en') ||
    a.title.localeCompare(b.title, 'en')
  );
}

/** The next one first; those that start on one day by their importance. */
export function byStart(a: CalendarEvent, b: CalendarEvent): number {
  return a.startsOn.localeCompare(b.startsOn, 'en') || compareEvents(a, b);
}

/** A date's events, as its agenda lists them (CAL-F-001): the first one decides line and tint. */
export function eventsOn<E extends CalendarEvent>(events: readonly E[], date: IsoDate): E[] {
  return events
    .filter(({ startsOn, endsOn }) => startsOn <= date && date <= endsOn)
    .sort(compareEvents);
}

/** What a student's own event can be, in the form's order (CAL-F-002). */
export const PERSONAL_EVENT_KINDS = ['exam', 'deadline', 'event', 'holiday'] as const;
export type PersonalEventKind = (typeof PERSONAL_EVENT_KINDS)[number];

/** `personal_events.title` and `personal_events.note` (6.4). */
export const EVENT_TITLE_MAX_LENGTH = 120;
export const EVENT_NOTE_MAX_LENGTH = 500;

/** A student's own event as it is saved. */
export interface EventDetails {
  title: string;
  kind: PersonalEventKind;
  startsOn: IsoDate;
  endsOn: IsoDate;
  note: string | null;
}

/** The same as its form has it: '' for what is empty. */
export interface EventInput extends EventDetails {
  note: string;
}

export type EventProblem = 'required' | 'too_long' | 'out_of_range' | 'CAL-411';

/** A date input gives '' until its date is a real one, but takes the year 0202. */
function dayProblem(date: IsoDate): 'required' | 'out_of_range' | null {
  if (!isIsoDate(date)) return 'required';
  return date < FIRST_DATE || date > LAST_DATE ? 'out_of_range' : null;
}

/** CAL-F-002: an event needs a title and two dates, the end not before the start (CAL-411). */
export function checkEvent(entry: EventInput): Checked<EventDetails, EventProblem> {
  const { kind, startsOn, endsOn } = entry;
  const title = cleanText(entry.title).trim();
  const note = cleanText(entry.note).trim();
  const errors: FieldError<EventDetails, EventProblem>[] = [];
  if (title === '') errors.push({ path: 'title', problem: 'required' });
  else if (codePointLength(title) > EVENT_TITLE_MAX_LENGTH) {
    errors.push({ path: 'title', problem: 'too_long' });
  }
  const startProblem = dayProblem(startsOn);
  const endProblem = dayProblem(endsOn);
  if (startProblem) errors.push({ path: 'startsOn', problem: startProblem });
  if (endProblem) errors.push({ path: 'endsOn', problem: endProblem });
  else if (!startProblem && endsOn < startsOn) errors.push({ path: 'endsOn', problem: 'CAL-411' });
  if (codePointLength(note) > EVENT_NOTE_MAX_LENGTH) {
    errors.push({ path: 'note', problem: 'too_long' });
  }
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, fields: { title, kind, startsOn, endsOn, note: note === '' ? null : note } };
}
