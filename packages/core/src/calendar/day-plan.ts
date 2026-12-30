// The student's day (spec 5.4 and 5.5): which classes it has, or why it has none. Home, Classes,
// the calendar and the calendar link all ask here, so they always agree.
import { isoWeekday, isWeekend, type IsoDate } from '../dates/local';
import { slotsOn, type SlotTimes } from '../timetable/slots';
import { outsideClasses, type CollegeDays } from './class-days';
import { eventsOn } from './events';

export interface StudentDays<S extends SlotTimes = SlotTimes> extends CollegeDays {
  /** The whole timetable (see `slotsOfSubjects`). */
  slots: readonly S[];
}

/** Why a day has no classes, as "No classes today: Diwali" says it (Stage 3 clarification d). */
export type NoClasses =
  | { why: 'holiday'; title: string }
  /** `free`: the timetable has nothing on that weekday. `noTimetable`: it has nothing at all. */
  | { why: 'noTimetable' | 'weekend' | 'notStarted' | 'ended' | 'free' };

export interface DayPlan<S> {
  /** In order. */
  classes: S[];
  /** Null on a day with classes. */
  noClasses: NoClasses | null;
}

/**
 * The timetable's classes on a date. A holiday has none, whether the college's or the student's
 * own, and neither has a day before the session's classes start or after they end. A class that
 * the student put on a weekend day does take place (Stage 3 D2).
 */
export function dayPlan<S extends SlotTimes>(
  date: IsoDate,
  { weekendDays, events, slots }: StudentDays<S>,
): DayPlan<S> {
  const none = (noClasses: NoClasses): DayPlan<S> => ({ classes: [], noClasses });
  if (slots.length === 0) return none({ why: 'noTimetable' });
  const holiday = eventsOn(events, date).find(({ kind }) => kind === 'holiday');
  if (holiday !== undefined) return none({ why: 'holiday', title: holiday.title });
  const outside = outsideClasses(date, events);
  const classes = outside === null ? slotsOn(slots, isoWeekday(date)) : [];
  if (classes.length > 0) return { classes, noClasses: null };
  return none({ why: isWeekend(date, weekendDays) ? 'weekend' : (outside ?? 'free') });
}
