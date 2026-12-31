import type { CourseRecord, SlotDetails } from '@attendo/core';
import { subjectShortName } from '../../lib/subject-name';
import type { TermSlots } from './timetable-store';

/** A subject as the timetable names and colours it. */
interface TimetableSubject {
  id: string;
  name: string;
  shortName: string;
  /** See `subjectColor`. */
  colorIndex: number;
}

/** A class of the week (spec 5.4), with what every screen says of it. */
export interface TimetableClass extends SlotDetails {
  id: string;
  subject: TimetableSubject;
}

export interface Timetable {
  /** The term's active subjects: what a class can be of. None: there is nothing to add one to. */
  subjects: TimetableSubject[];
  /** In no order: core's `slotsOn` has a weekday's, and `dayPlan` a date's. */
  classes: TimetableClass[];
}

/** The timetable as the screens read it, from the rows on the device. */
export function timetableOf(
  { subjects, slots }: TermSlots,
  courses: readonly Pick<CourseRecord, 'id' | 'shortName'>[],
): Timetable {
  const named = subjects.map((subject) => ({
    id: subject.id,
    name: subject.name,
    shortName: subjectShortName(subject, courses),
    colorIndex: subject.color_index,
  }));
  return {
    subjects: named,
    classes: slots.flatMap((slot) => {
      const subject = named.find(({ id }) => id === slot.subject_id);
      if (subject === undefined) return [];
      return {
        id: slot.id,
        subject,
        subjectId: slot.subject_id,
        weekday: slot.weekday,
        startsAt: slot.starts_at,
        endsAt: slot.ends_at,
        room: slot.room,
      };
    }),
  };
}
