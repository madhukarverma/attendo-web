import { describe, expect, test } from 'vitest';
import {
  buildSubjectDrafts,
  checkSubject,
  courseDrafts,
  coursesToAdd,
  nextColorIndex,
  subjectChoices,
  type SubjectInput,
  type SubjectProblem,
} from './subjects';
import type { BuildSubjectDraftsInput, SubjectSelection } from './subjects';
import { courses, electiveSlots } from '../test-fixtures/nitt';

const noSelection: SubjectSelection = { courseIds: [], electiveChoices: {}, custom: [] };

function input(
  semester: number,
  selection: Partial<SubjectSelection>,
  minAttendancePercent = 75,
): BuildSubjectDraftsInput {
  return {
    courses,
    electiveSlots,
    semester,
    termId: `term-${String(semester)}`,
    minAttendancePercent,
    selection: { ...noSelection, ...selection },
  };
}

function checkedIds(semester: number): string[] {
  return subjectChoices({ courses, electiveSlots, semester })
    .courses.filter((choice) => choice.checked)
    .map((choice) => choice.courseId);
}

describe('subjectChoices', () => {
  test('ONB-F-003 shows every Semester I course checked, theory then lab, by code', () => {
    const { courses: choices, electiveSlots: slots } = subjectChoices({
      courses,
      electiveSlots,
      semester: 1,
    });
    expect(choices.map((choice) => [choice.code, choice.type, choice.checked])).toEqual([
      ['CA711', 'theory', true],
      ['CA713', 'theory', true],
      ['CA715', 'theory', true],
      ['CA717', 'theory', true],
      ['CA719', 'theory', true],
      ['CA701', 'lab', true],
      ['CA703', 'lab', true],
    ]);
    expect(slots).toEqual([]);
  });

  test('ONB-F-003 each course shows its code, name and short name', () => {
    const [first] = subjectChoices({ courses, electiveSlots, semester: 1 }).courses;
    expect(first).toEqual({
      courseId: 'course-CA711',
      code: 'CA711',
      name: 'Problem Solving and Programming',
      shortName: 'Python',
      type: 'theory',
      checked: true,
    });
  });

  test('ONB-F-003 project work starts unchecked', () => {
    const choices = subjectChoices({ courses, electiveSlots, semester: 5 }).courses;
    expect(choices.map((choice) => [choice.code, choice.checked])).toEqual([
      ['CA731', true],
      ['CA70A', true],
      ['CA749', false],
    ]);
  });

  test('ONB-F-003 offers one picker per elective slot with its group, nothing preselected', () => {
    const slots = subjectChoices({ courses, electiveSlots, semester: 3 }).electiveSlots;
    expect(slots).toHaveLength(1);
    expect(slots[0]?.name).toBe('Elective-I');
    expect(slots[0]?.credits).toBe(3);
    expect(slots[0]?.options.map((option) => option.code)).toEqual([
      'CA7A1',
      'CA7A2',
      'CA7A3',
      'CA7A4',
      'CA7A5',
      'CA7A6',
    ]);
    expect(slots[0]?.options[0]).toEqual({
      courseId: 'course-CA7A1',
      code: 'CA7A1',
      name: 'Data Science',
      shortName: 'Data Sci',
    });
  });

  test("ONB-F-003 orders a semester's slots by name and keeps each to its own group", () => {
    const slots = subjectChoices({ courses, electiveSlots, semester: 5 }).electiveSlots;
    expect(slots.map((slot) => [slot.name, slot.options.map((option) => option.code)])).toEqual([
      ['Elective-IV', ['CA7C4', 'CA7C5']],
      ['Elective-V', ['CA7D3', 'CA7D7']],
    ]);
  });

  test('ONB-F-003 electives never appear in the semester checklist', () => {
    const codes = [1, 3, 5].flatMap((semester) =>
      subjectChoices({ courses, electiveSlots, semester }).courses.map((choice) => choice.code),
    );
    expect(codes.some((code) => code.startsWith('CA7A'))).toBe(false);
  });
});

describe('buildSubjectDrafts', () => {
  test('ONB-F-003 copies type, lecture hours and credits, and starts at the institution minimum', () => {
    const result = buildSubjectDrafts(input(1, { courseIds: checkedIds(1) }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.drafts).toHaveLength(7);
    expect(result.drafts[0]).toEqual({
      courseId: 'course-CA711',
      termId: 'term-1',
      name: 'Problem Solving and Programming',
      code: 'CA711',
      type: 'theory',
      targetPercent: 75,
      lectureHours: 40,
      credits: 3,
      colorIndex: 0,
    });
    expect(result.drafts[5]).toMatchObject({
      code: 'CA701',
      type: 'lab',
      lectureHours: null,
      credits: 2,
      colorIndex: 5,
    });
  });

  test('ACAD-F-001 the target comes from the institution, not a fixed 75', () => {
    const result = buildSubjectDrafts(input(1, { courseIds: ['course-CA711'] }, 80));
    expect(result.ok && result.drafts[0]?.targetPercent).toBe(80);
  });

  test('ONB-F-003 unchecked courses are left out and the screen order is kept', () => {
    const result = buildSubjectDrafts(
      input(1, { courseIds: ['course-CA703', 'course-CA719', 'course-CA711'] }),
    );
    expect(result.ok && result.drafts.map((draft) => draft.code)).toEqual([
      'CA711',
      'CA719',
      'CA703',
    ]);
  });

  test('ONB-F-003 repeated course ids count once', () => {
    const result = buildSubjectDrafts(input(1, { courseIds: ['course-CA711', 'course-CA711'] }));
    expect(result.ok && result.drafts).toHaveLength(1);
  });

  test('ONB-F-003 project work can be checked and stays type other', () => {
    const result = buildSubjectDrafts(input(5, { courseIds: ['course-CA749'] }));
    expect(result.ok && result.drafts[0]).toMatchObject({ code: 'CA749', type: 'other' });
  });

  test('ONB-F-003 a chosen elective becomes a theory subject after the courses', () => {
    const result = buildSubjectDrafts(
      input(5, {
        courseIds: ['course-CA731'],
        electiveChoices: { 'slot-V': 'course-CA7D3', 'slot-IV': 'course-CA7C5' },
      }),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.drafts.map((draft) => [draft.code, draft.type, draft.credits])).toEqual([
      ['CA731', 'theory', 3],
      ['CA7C5', 'theory', 4],
      ['CA7D3', 'theory', 4],
    ]);
    expect(result.drafts[1]?.lectureHours).toBe(45);
  });

  test('ONB-F-003 "Not decided yet" adds no subject', () => {
    const result = buildSubjectDrafts(
      input(3, { courseIds: ['course-CA721'], electiveChoices: { 'slot-I': null } }),
    );
    expect(result.ok && result.drafts.map((draft) => draft.code)).toEqual(['CA721']);
  });

  test('ONB-F-003 an elective from another group is refused', () => {
    const result = buildSubjectDrafts(input(3, { electiveChoices: { 'slot-I': 'course-CA7C4' } }));
    expect(result).toEqual({
      ok: false,
      errors: [{ path: 'electiveChoices.slot-I', problem: 'invalid_elective' }],
    });
  });

  test('ONB-F-003 a course id that is not an elective is refused as an elective', () => {
    const result = buildSubjectDrafts(input(3, { electiveChoices: { 'slot-I': 'course-CA721' } }));
    expect(!result.ok && result.errors[0]?.problem).toBe('invalid_elective');
  });

  test('ONB-F-003 the same elective cannot fill two slots', () => {
    const shared = electiveSlots.map((slot) =>
      slot.id === 'slot-V' ? { ...slot, electiveGroup: 'C' } : slot,
    );
    const result = buildSubjectDrafts({
      ...input(5, {
        electiveChoices: { 'slot-IV': 'course-CA7C4', 'slot-V': 'course-CA7C4' },
      }),
      electiveSlots: shared,
    });
    expect(result).toEqual({
      ok: false,
      errors: [{ path: 'electiveChoices.slot-V', problem: 'duplicate_elective' }],
    });
  });

  test('ONB-F-003 a slot of another semester or an unknown slot is refused', () => {
    const result = buildSubjectDrafts(
      input(1, {
        courseIds: ['course-CA711'],
        electiveChoices: { 'slot-I': 'course-CA7A1', nope: null },
      }),
    );
    expect(!result.ok && result.errors).toEqual([
      { path: 'electiveChoices.slot-I', problem: 'unknown_slot' },
      { path: 'electiveChoices.nope', problem: 'unknown_slot' },
    ]);
  });

  test('ONB-F-003 a course of another semester is refused', () => {
    const result = buildSubjectDrafts(
      input(1, { courseIds: ['course-CA711', 'course-CA721', 'course-CA7A1'] }),
    );
    expect(!result.ok && result.errors).toEqual([
      { path: 'courseIds.1', problem: 'unknown_course' },
      { path: 'courseIds.2', problem: 'unknown_course' },
    ]);
  });

  test('ONB-F-003 "Add another subject" takes name, code and type, trimmed', () => {
    const result = buildSubjectDrafts(
      input(1, {
        courseIds: ['course-CA711'],
        custom: [
          { name: '  Summer Internship ', code: ' INT01 ', type: 'other' },
          { name: 'Soft Skills', code: '   ', type: 'theory' },
        ],
      }),
    );
    expect(result.ok && result.drafts.slice(1)).toEqual([
      {
        courseId: null,
        termId: 'term-1',
        name: 'Summer Internship',
        code: 'INT01',
        type: 'other',
        targetPercent: 75,
        lectureHours: null,
        credits: null,
        colorIndex: 1,
      },
      {
        courseId: null,
        termId: 'term-1',
        name: 'Soft Skills',
        code: null,
        type: 'theory',
        targetPercent: 75,
        lectureHours: null,
        credits: null,
        colorIndex: 2,
      },
    ]);
  });

  test('ONB-F-003 a custom subject alone is enough', () => {
    const result = buildSubjectDrafts(
      input(1, { custom: [{ name: 'French', code: '', type: 'lab' }] }),
    );
    expect(result.ok && result.drafts[0]?.type).toBe('lab');
  });

  test('ONB-F-003 custom subjects are checked: name, code length and type', () => {
    const result = buildSubjectDrafts(
      input(1, {
        custom: [
          { name: '   ', code: 'ABCDEFGHIJKLM', type: 'seminar' },
          { name: 'x'.repeat(81), code: 'ABCDEFGHIJKL', type: 'theory' },
          { name: 'é'.repeat(80), code: '', type: 'lab' },
        ],
      }),
    );
    expect(!result.ok && result.errors).toEqual([
      { path: 'custom.0.name', problem: 'required' },
      { path: 'custom.0.code', problem: 'too_long' },
      { path: 'custom.0.type', problem: 'invalid_type' },
      { path: 'custom.1.name', problem: 'too_long' },
    ]);
  });

  test('ONB-F-003 a custom code may not repeat a chosen subject code, in any case', () => {
    const result = buildSubjectDrafts(
      input(3, {
        courseIds: ['course-CA721'],
        electiveChoices: { 'slot-I': 'course-CA7A2' },
        custom: [
          { name: 'Again', code: 'ca721', type: 'theory' },
          { name: 'Elective again', code: 'CA7A2', type: 'theory' },
          { name: 'Club', code: 'CLUB', type: 'other' },
          { name: 'Club twice', code: 'club', type: 'other' },
          { name: 'Unchecked course code', code: 'CA725', type: 'theory' },
        ],
      }),
    );
    expect(!result.ok && result.errors).toEqual([
      { path: 'custom.0.code', problem: 'duplicate_code' },
      { path: 'custom.1.code', problem: 'duplicate_code' },
      { path: 'custom.3.code', problem: 'duplicate_code' },
    ]);
  });

  test('ONB-F-003 at least one subject is required', () => {
    expect(buildSubjectDrafts(input(1, {}))).toEqual({
      ok: false,
      errors: [{ path: 'selection', problem: 'no_subjects' }],
    });
    expect(buildSubjectDrafts(input(3, { electiveChoices: { 'slot-I': null } }))).toEqual({
      ok: false,
      errors: [{ path: 'selection', problem: 'no_subjects' }],
    });
  });

  test('ONB-F-003 colours count 0 to 7 and wrap', () => {
    const custom = Array.from({ length: 3 }, (_, index) => ({
      name: `Extra ${String(index)}`,
      code: '',
      type: 'theory',
    }));
    const result = buildSubjectDrafts(input(1, { courseIds: checkedIds(1), custom }));
    expect(result.ok && result.drafts.map((draft) => draft.colorIndex)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 0, 1,
    ]);
  });

  test('ACAD-F-001 refuses a minimum that is not a whole number from 1 to 100', () => {
    for (const bad of [0, 101, 74.5, Number.NaN]) {
      expect(() => buildSubjectDrafts(input(1, { courseIds: ['course-CA711'] }, bad))).toThrow(
        RangeError,
      );
    }
  });
});

describe('checkSubject', () => {
  const typed = (change: Partial<SubjectInput> = {}): SubjectInput => ({
    name: 'DS',
    code: '',
    type: 'theory',
    target: '75',
    lectureHours: '',
    credits: '',
    colorIndex: 5,
    ...change,
  });

  test('ONB-F-006 8.4 a subject added or edited later: trimmed, empty ones null', () => {
    const entry = typed({ name: '  Research Methods ', code: ' RM01 ', type: 'lab' });
    expect(
      checkSubject({ ...entry, target: ' 80 ', lectureHours: ' 40', credits: '3.5 ' }, []),
    ).toEqual({
      ok: true,
      fields: {
        name: 'Research Methods',
        code: 'RM01',
        type: 'lab',
        targetPercent: 80,
        lectureHours: 40,
        credits: 3.5,
        colorIndex: 5,
      },
    });
    const blank = typed({ code: '   ', type: 'other', lectureHours: ' ', credits: ' ' });
    expect(checkSubject(blank, ['CA711'])).toEqual({
      ok: true,
      fields: {
        name: 'DS',
        code: null,
        type: 'other',
        targetPercent: 75,
        lectureHours: null,
        credits: null,
        colorIndex: 5,
      },
    });
  });

  test('ONB-F-006 the name is required and both fields keep their column limits', () => {
    expect(checkSubject(typed({ name: ' ', code: 'X'.repeat(13) }), [])).toEqual({
      ok: false,
      errors: [
        { path: 'name', problem: 'required' },
        { path: 'code', problem: 'too_long' },
      ],
    });
    // 80 code points pass, 81 don't: an emoji counts once, as in Postgres.
    expect(checkSubject(typed({ name: '😀'.repeat(80) }), []).ok).toBe(true);
    expect(checkSubject(typed({ name: 'a'.repeat(81) }), [])).toEqual({
      ok: false,
      errors: [{ path: 'name', problem: 'too_long' }],
    });
  });

  test('ONB-F-006 what a paste brings unseen, such as a NUL from a PDF, is no part of either', () => {
    const pasted = typed({ name: 'Maths\u0000 II\ud83e', code: '\u0007CA711\u009f' });
    expect(checkSubject(pasted, [])).toMatchObject({
      ok: true,
      fields: { name: 'Maths II', code: 'CA711' },
    });
    expect(checkSubject({ ...pasted, name: '\u0000 ' }, ['CA711'])).toEqual({
      ok: false,
      errors: [
        { path: 'name', problem: 'required' },
        { path: 'code', problem: 'duplicate_code' },
      ],
    });
    // What can be seen stays: an emoji, a tab and the ends of a line.
    expect(checkSubject(typed({ name: 'Yoga\t🧘\r\nII' }), [])).toMatchObject({
      fields: { name: 'Yoga\t🧘\r\nII' },
    });
    // Words stay apart: a line break in a slide's title is a vertical tab.
    expect(checkSubject(typed({ name: 'Discrete\vMaths\fand\u0085Logic\v' }), [])).toMatchObject({
      fields: { name: 'Discrete Maths and Logic' },
    });
  });

  test("ONB-F-006 a code may not repeat another subject's of the term, in any case", () => {
    expect(checkSubject(typed({ code: 'ca711' }), [null, ' CA711 '])).toEqual({
      ok: false,
      errors: [{ path: 'code', problem: 'duplicate_code' }],
    });
    expect(checkSubject(typed({ code: 'CA712' }), ['CA711']).ok).toBe(true);
  });

  test.each<[string, SubjectProblem, string[], string[]]>([
    ['target', 'invalid_target', ['1', '75', '100'], ['', '0', '101', '75%', '74.5', '-5', '1e2']],
    ['lectureHours', 'invalid_lecture_hours', ['0', '40', '200'], ['201', '40.5', '-1', 'forty']],
    ['credits', 'invalid_credits', ['0', '4', '3.5', '99.9'], ['100', '3.25', '3.', '.5', '-1']],
  ])('8.4 the %s keeps the limits of its column', (field, problem, good, bad) => {
    for (const value of good) {
      expect(checkSubject(typed({ [field]: value }), []).ok, value).toBe(true);
    }
    for (const value of bad) {
      expect(checkSubject(typed({ [field]: value }), []), value).toEqual({
        ok: false,
        errors: [{ path: field, problem }],
      });
    }
  });

  test('ONB-F-006 8.4 every problem at once, in the order of the form', () => {
    const entry = typed({ name: '', code: 'CA711', type: 'elective' });
    expect(
      checkSubject({ ...entry, target: '0', lectureHours: 'x', credits: 'x' }, ['CA711']),
    ).toEqual({
      ok: false,
      errors: [
        { path: 'name', problem: 'required' },
        { path: 'code', problem: 'duplicate_code' },
        { path: 'type', problem: 'invalid_type' },
        { path: 'target', problem: 'invalid_target' },
        { path: 'lectureHours', problem: 'invalid_lecture_hours' },
        { path: 'credits', problem: 'invalid_credits' },
      ],
    });
  });
});

describe('nextColorIndex', () => {
  test('ONB-F-006 a new subject takes the least used colour, the lowest on a tie', () => {
    expect(nextColorIndex([])).toBe(0);
    expect(nextColorIndex([0, 1, 2])).toBe(3);
    expect(nextColorIndex([0, 1, 2, 3, 4, 5, 6, 7])).toBe(0);
    expect(nextColorIndex([0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 3])).toBe(2);
  });

  test('ONB-F-006 values outside 0 to 7 are ignored', () => {
    expect(nextColorIndex([0, -1, 8, 2.5, 1])).toBe(2);
  });
});

describe('8.4 coursesToAdd', () => {
  /** Semester III's groups for a term with these subjects: each semester with its codes. */
  function left(...subjects: { courseId: string | null; code: string | null }[]) {
    return coursesToAdd({ courses, semester: 3, subjects }).map((group) => [
      group.semester,
      group.courses.map((course) => course.code),
    ]);
  }
  const linked = (code: string) => ({ courseId: `course-${code}`, code });

  test("8.4 this semester's first, then the electives by group, then the other semesters'", () => {
    expect(left()).toEqual([
      [3, ['CA721', 'CA725', 'CA705']],
      [
        null,
        ['CA7A1', 'CA7A2', 'CA7A3', 'CA7A4', 'CA7A5', 'CA7A6', 'CA7C4', 'CA7C5', 'CA7D3', 'CA7D7'],
      ],
      [1, ['CA711', 'CA713', 'CA715', 'CA717', 'CA719', 'CA701', 'CA703']],
      [5, ['CA731', 'CA70A', 'CA749']],
    ]);
  });

  test('8.4 a group lists its electives by code, whatever order the pack has them in', () => {
    const reversed = coursesToAdd({ courses: courses.toReversed(), semester: 3, subjects: [] });
    expect(reversed).toEqual(coursesToAdd({ courses, semester: 3, subjects: [] }));
    // Another college's codes may not follow its groups (ACAD-F-001).
    const moved = courses.map((course) =>
      course.code === 'CA7A1' ? { ...course, electiveGroup: 'Z' } : course,
    );
    const last = coursesToAdd({ courses: moved, semester: 3, subjects: [] })[1]?.courses.at(-1);
    expect(last?.code).toBe('CA7A1');
  });

  test('8.4 a course as onboarding lists it: code, name and short name', () => {
    const [group] = coursesToAdd({ courses, semester: 1, subjects: [] });
    expect(group?.courses[0]).toEqual({
      courseId: 'course-CA711',
      code: 'CA711',
      name: 'Problem Solving and Programming',
      shortName: 'Python',
    });
  });

  test('8.4 leaves out what the term has, and a semester with nothing left', () => {
    const groups = left(linked('CA721'), linked('CA725'), linked('CA705'), linked('CA7A1'));
    expect(groups.map(([semester]) => semester)).toEqual([null, 1, 5]);
    expect(groups[0]?.[1]).not.toContain('CA7A1');
  });

  test("8.4 a subject typed with a course's code stands for it, in any case", () => {
    expect(left({ courseId: null, code: ' ca725 ' })[0]).toEqual([3, ['CA721', 'CA705']]);
    // One that only shares its semester doesn't.
    expect(left({ courseId: null, code: null })[0]).toEqual([3, ['CA721', 'CA725', 'CA705']]);
    // A subject of the course stands for it whatever its code is now.
    expect(left({ courseId: 'course-CA725', code: 'SE-B' })[0]).toEqual([3, ['CA721', 'CA705']]);
  });

  test('8.4 is empty once the term has every course', () => {
    expect(left(...courses.map((course) => linked(course.code)))).toEqual([]);
  });
});

describe('8.4 courseDrafts', () => {
  const picked = (...codes: string[]) =>
    courseDrafts({
      courses,
      courseIds: codes.map((code) => `course-${code}`),
      termId: 'term-3',
      minAttendancePercent: 80,
      usedColors: [0, 1, 3],
    });

  test("8.4 a picked course is a subject of the term with the course's hours and credits, and the college's target", () => {
    expect(picked('CA7A1')).toEqual([
      {
        courseId: 'course-CA7A1',
        termId: 'term-3',
        name: 'Data Science',
        code: 'CA7A1',
        type: 'theory',
        targetPercent: 80,
        lectureHours: 45,
        credits: 3,
        colorIndex: 2,
      },
    ]);
  });

  test('8.4 each takes the colour used least by then, in the order they are picked in', () => {
    const drafts = picked('CA705', 'CA721', 'CA7A2', 'CA7A3', 'CA7A4', 'CA7A5');
    expect(drafts.map((draft) => [draft.code, draft.colorIndex])).toEqual([
      ['CA705', 2],
      ['CA721', 4],
      ['CA7A2', 5],
      ['CA7A3', 6],
      ['CA7A4', 7],
      ['CA7A5', 0],
    ]);
  });

  test('8.4 a course the pack no longer has is left out', () => {
    expect(picked('CA999', 'CA705').map((draft) => draft.code)).toEqual(['CA705']);
  });
});
