// The subjects step shared by onboarding (ONB-F-003) and the semester move (ACAD-F-002).
import type { CourseRecord, ElectiveSlotRecord, SubjectType } from './types';

export interface CourseChoice<C extends CourseRecord = CourseRecord> {
  course: C;
  /** Checked at first, except project work (type 'other'), where no attendance is taken. */
  checked: boolean;
}

export interface ElectiveChoice<C extends CourseRecord = CourseRecord> {
  slot: ElectiveSlotRecord;
  /** The slot's group's electives, by code. Nothing is preselected; "Not decided yet" is allowed. */
  options: C[];
}

export interface SemesterCourseChoices<C extends CourseRecord = CourseRecord> {
  courses: CourseChoice<C>[];
  electives: ElectiveChoice<C>[];
}

const byCode = (a: CourseRecord, b: CourseRecord): number => a.code.localeCompare(b.code);

/**
 * ONB-F-003: every course of the semester, checked except project work, then one picker per
 * elective slot of the semester listing that group's programme electives.
 */
export function semesterCourseChoices<C extends CourseRecord>(
  courses: readonly C[],
  electiveSlots: readonly ElectiveSlotRecord[],
  semester: number,
): SemesterCourseChoices<C> {
  return {
    courses: courses
      .filter((course) => course.semesterNumber === semester && course.type !== 'elective')
      .map((course) => ({ course, checked: course.type !== 'other' })),
    electives: electiveSlots
      .filter((slot) => slot.semesterNumber === semester)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((slot) => ({
        slot,
        options: courses
          .filter(
            (course) => course.type === 'elective' && course.electiveGroup === slot.electiveGroup,
          )
          .sort(byCode),
      })),
  };
}

/** A subject copies its course's type, except that an elective becomes theory (ONB-F-003). */
export function subjectTypeFor(course: Pick<CourseRecord, 'type'>): SubjectType {
  return course.type === 'elective' ? 'theory' : course.type;
}
