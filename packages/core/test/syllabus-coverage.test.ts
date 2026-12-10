import { describe, expect, test } from 'vitest';
import {
  courseCoverage,
  coveredUnits,
  syllabusOverview,
  type SyllabusCourse,
} from '../src/syllabus/coverage';

const units = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: `${prefix}${String(index + 1)}` }));

const python: SyllabusCourse = { id: 'CA711', lectureHours: 40, units: units('py', 5) };
const maths: SyllabusCourse = { id: 'CA713', lectureHours: 40, units: units('m', 3) };
const lab: SyllabusCourse = { id: 'CA717', lectureHours: null, units: units('lab', 1) };

const covered = coveredUnits([
  { courseUnitId: 'py1', coveredOn: '2026-08-20' },
  { courseUnitId: 'py2', coveredOn: '2026-09-01' },
  { courseUnitId: 'm1', coveredOn: '2026-09-02' },
  { courseUnitId: 'm2', coveredOn: '2026-09-10' },
]);

describe('SYL-F-001 syllabus coverage', () => {
  test('SYL-F-001 each covered unit keeps its date', () => {
    expect(covered.get('py2')).toBe('2026-09-01');
    expect(covered.has('py3')).toBe(false);
  });

  test('SYL-F-001 a course bar is units covered over units', () => {
    expect(courseCoverage(python, covered)).toEqual({ covered: 2, total: 5, percent: 40 });
  });

  test('SYL-F-001 percent rounds down, so 100 means every unit is covered', () => {
    expect(courseCoverage(maths, covered).percent).toBe(66);
    const big = { id: 'big', lectureHours: null, units: units('u', 200) };
    const allButOne = coveredUnits(
      big.units.slice(1).map((unit) => ({ courseUnitId: unit.id, coveredOn: '2026-09-15' })),
    );
    expect(courseCoverage(big, allButOne).percent).toBe(99);
  });

  test('SYL-F-001 a course without units shows 0 of 0', () => {
    const empty = { id: 'CA749', lectureHours: null, units: [] };
    expect(courseCoverage(empty, covered)).toEqual({ covered: 0, total: 0, percent: 0 });
  });

  test('SYL-F-001 the overview totals courses, units and hours, weighting coverage by unit', () => {
    expect(syllabusOverview([python, maths, lab], covered)).toEqual({
      courses: 3,
      units: 9,
      hours: 80,
      coverage: { covered: 4, total: 9, percent: 44 },
    });
    expect(syllabusOverview([], covered).coverage).toEqual({ covered: 0, total: 0, percent: 0 });
  });
});
