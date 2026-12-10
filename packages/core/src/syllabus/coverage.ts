// Syllabus coverage for the Syllabus tab (SYL-F-001) and the subject page (8.4).
import type { LocalDate } from '../tasks/local-date';

export interface SyllabusCourse {
  id: string;
  /** Contact hours from the college pack; null for labs, projects and courses without them. */
  lectureHours: number | null;
  units: readonly { id: string }[];
}

export interface SyllabusProgress {
  courseUnitId: string;
  coveredOn: LocalDate;
}

export interface Coverage {
  covered: number;
  total: number;
  /** Whole percent, rounded down, so it reads 100 only when every unit is covered. */
  percent: number;
}

/** Covered dates per unit ID, from `syllabus_progress` rows that aren't soft deleted. */
export function coveredUnits(
  progress: readonly SyllabusProgress[],
): ReadonlyMap<string, LocalDate> {
  return new Map(progress.map((row) => [row.courseUnitId, row.coveredOn]));
}

function coverage(covered: number, total: number): Coverage {
  return { covered, total, percent: total === 0 ? 0 : Math.floor((covered * 100) / total) };
}

/** SYL-F-001: a course's bar, by units covered. */
export function courseCoverage(
  course: SyllabusCourse,
  covered: ReadonlyMap<string, LocalDate>,
): Coverage {
  return coverage(course.units.filter((unit) => covered.has(unit.id)).length, course.units.length);
}

export interface SyllabusOverview {
  courses: number;
  units: number;
  /** The sum of the courses' lecture hours; courses without hours add nothing. */
  hours: number;
  /** Units covered out of every unit, so a long course weighs more than a short one. */
  coverage: Coverage;
}

/** SYL-F-001 overview: total courses, units and hours, and overall coverage. */
export function syllabusOverview(
  courses: readonly SyllabusCourse[],
  covered: ReadonlyMap<string, LocalDate>,
): SyllabusOverview {
  const perCourse = courses.map((course) => courseCoverage(course, covered));
  return {
    courses: courses.length,
    units: perCourse.reduce((sum, row) => sum + row.total, 0),
    hours: courses.reduce((sum, course) => sum + (course.lectureHours ?? 0), 0),
    coverage: coverage(
      perCourse.reduce((sum, row) => sum + row.covered, 0),
      perCourse.reduce((sum, row) => sum + row.total, 0),
    ),
  };
}
