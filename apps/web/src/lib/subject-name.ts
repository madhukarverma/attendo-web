import { shortName, type CourseRecord } from '@attendo/core';
import type { SubjectRow } from '@attendo/db';

/** A subject's short name (5.2): its course's own, where the programme gives it one. */
export function subjectShortName(
  subject: Pick<SubjectRow, 'name' | 'type' | 'course_id'>,
  courses: readonly Pick<CourseRecord, 'id' | 'shortName'>[],
): string {
  return shortName({
    name: subject.name,
    courseShortName: courses.find((course) => course.id === subject.course_id)?.shortName,
    subjectType: subject.type,
  });
}
