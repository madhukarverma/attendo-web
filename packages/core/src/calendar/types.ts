// Academic calendar shapes (spec 5.5, 6.2, 6.4).
import type { IsoDate, Weekday } from '../dates/iso-date';

export type { IsoDate, Weekday };

export type CalendarKind =
  'classes_start' | 'classes_end' | 'holiday' | 'exam' | 'deadline' | 'event';

export type EventSource = 'official' | 'class_group' | 'personal';

/** Any event a student sees: official, class group or personal. `endsOn >= startsOn`. */
export interface CalendarEvent {
  id: string;
  startsOn: IsoDate;
  endsOn: IsoDate;
  kind: CalendarKind;
  title: string;
  source: EventSource;
}

/** A published institution event (table `calendar_events`) with its audience (spec 5.5). */
export interface InstitutionEvent extends CalendarEvent {
  source: 'official';
  /** Null means every programme. */
  programmeId: string | null;
  /** Null means every session, otherwise like '2027-01'. */
  session: string | null;
  /** Null means every semester of the session. */
  semesters: readonly number[] | null;
}

/** Who is looking: the student's programme and current term. */
export interface StudentScope {
  programmeId: string;
  session: string;
  semester: number;
}
