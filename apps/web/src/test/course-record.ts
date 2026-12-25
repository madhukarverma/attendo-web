import type { CourseRecord } from '@attendo/core';

/** A course of the programme (spec 6.2), for tests: theory of Semester I, with 40 lectures. */
export function courseRecord(
  code: string,
  name: string,
  change: Partial<CourseRecord> = {},
): CourseRecord {
  return {
    id: `course-${code.toLowerCase()}`,
    code,
    name,
    shortName: null,
    type: 'theory',
    semesterNumber: 1,
    lectureHours: 40,
    credits: 3,
    electiveGroup: null,
    ...change,
  };
}
