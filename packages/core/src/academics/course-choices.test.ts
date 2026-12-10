import { describe, expect, it } from 'vitest';
import { seedCourses, seedElectiveSlots } from '../test-support/seed';
import { semesterCourseChoices, subjectTypeFor } from './course-choices';

const codes = (semester: number) => {
  const choices = semesterCourseChoices(seedCourses, seedElectiveSlots, semester);
  return {
    checked: choices.courses.filter((c) => c.checked).map((c) => c.course.code),
    unchecked: choices.courses.filter((c) => !c.checked).map((c) => c.course.code),
    electives: choices.electives.map((e) => [e.slot.name, e.options.map((o) => o.code)]),
  };
};

describe('ONB-F-003 subjects step, reused by ACAD-F-002', () => {
  it('ACAD-F-002 offers CA710, CA712, CA714, CA716, CA718, CA702 and CA704 checked for Semester II', () => {
    expect(codes(2)).toEqual({
      checked: ['CA710', 'CA712', 'CA714', 'CA716', 'CA718', 'CA702', 'CA704'],
      unchecked: [],
      electives: [],
    });
  });

  it('ONB-F-003 leaves project work unchecked and offers each elective slot its group', () => {
    const five = codes(5);
    expect(five.unchecked).toEqual(['CA749']);
    expect(five.electives.map(([name]) => name)).toEqual(['Elective-IV', 'Elective-V']);
    const [, groupC] = five.electives[0] ?? [];
    expect(groupC).toEqual(
      seedCourses
        .filter((c) => c.electiveGroup === 'C')
        .map((c) => c.code)
        .sort(),
    );
    expect(groupC?.length).toBeGreaterThan(0);
  });

  it('ONB-F-003 an elective becomes a theory subject; other types are copied', () => {
    expect(subjectTypeFor({ type: 'elective' })).toBe('theory');
    expect(subjectTypeFor({ type: 'lab' })).toBe('lab');
    expect(subjectTypeFor({ type: 'other' })).toBe('other');
    expect(subjectTypeFor({ type: 'theory' })).toBe('theory');
  });
});
