import { createSummaryMemo, type SlotDetails } from '@attendo/core';
import { describe, expect, it } from 'vitest';
import { subjectRow } from '../../test/subject-row';
import { dayRows, type DayRowsInput } from './class-rows';
import type { DayMark, TermMarks } from './term-marks';

// Spec 8.4, list mode: a row per active subject, with its numbers for the term and its mark for
// the day; in class order, or A to Z by short name on a day without classes.

/** `count` marks of one kind on days before the 15th. */
function marks(subjectId: string, status: DayMark['status'], count: number, from = 1): DayMark[] {
  return Array.from({ length: count }, (_, index) => ({
    subject_id: subjectId,
    date: `2026-08-${String(from + index).padStart(2, '0')}`,
    status,
    sessions: 1,
  }));
}

const DATE = '2026-09-15';
const courses = [
  { id: 'course-dsa', shortName: 'DSA' },
  { id: 'course-maths', shortName: 'Maths' },
  { id: 'course-lab', shortName: null },
];
const input = (): DayRowsInput => ({
  date: DATE,
  classes: [],
  courses,
  summaryOf: createSummaryMemo(),
  refused: [],
});
/** All of them: without classes nothing is folded. */
const classRows = (term: TermMarks, given: DayRowsInput) => dayRows(term, given).listed;
/** A class on DATE, a Tuesday. */
const at = (subjectId: string, startsAt: string, endsAt: string): SlotDetails => ({
  subjectId,
  weekday: 2,
  startsAt,
  endsAt,
  room: null,
});

describe('8.4 the rows of the Classes screen', () => {
  it('8.4 are A to Z by short name: the course’s own, or one made from the name (5.2)', () => {
    const subjects = [
      subjectRow('os', 'Operating Systems'),
      subjectRow('maths', 'Probability and Statistics', { course_id: 'course-maths' }),
      subjectRow('lab', 'Data Structures Lab using C', { course_id: 'course-lab', type: 'lab' }),
      subjectRow('dsa', 'Data Structures and Applications', { course_id: 'course-dsa' }),
      // Not a course of this programme any more.
      subjectRow('gone', 'Compilers', { course_id: 'course-gone' }),
    ];
    const rows = classRows({ subjects, marks: [] }, input());
    expect(rows.map((row) => [row.shortName, row.name])).toEqual([
      ['Compiler', 'Compilers'],
      ['DSA', 'Data Structures and Applications'],
      ['DSC Lab', 'Data Structures Lab using C'],
      ['Maths', 'Probability and Statistics'],
      ['OS', 'Operating Systems'],
    ]);
  });

  it('5.1 9.2 carry the term’s numbers and what they mean for the subject’s own target', () => {
    const subjects = [
      subjectRow('a', 'Ahead'),
      subjectRow('b', 'Barely'),
      subjectRow('c', 'Cutting it', { target_percent: 90 }),
      subjectRow('d', 'Demanding', { target_percent: 85 }),
    ];
    const all = [
      ...marks('a', 'present', 17),
      ...marks('a', 'absent', 3, 18),
      ...marks('b', 'present', 3),
      ...marks('b', 'absent', 1, 4),
      ...marks('c', 'present', 17),
      ...marks('c', 'absent', 3, 18),
      ...marks('d', 'present', 17),
      ...marks('d', 'absent', 3, 18),
    ];
    const rows = classRows({ subjects, marks: all }, input());
    expect(rows.map((row) => [row.name, row.summary.percent, row.tone])).toEqual([
      ['Ahead', 85, 'onTrack'],
      ['Barely', 75, 'close'],
      ['Cutting it', 85, 'below'],
      ['Demanding', 85, 'close'],
    ]);
    expect(rows[2]?.targetPercent).toBe(90);
  });

  it('5.1 have no lectures left to speak of when none are planned', () => {
    const subjects = [40, 0, null].map((lecture_hours, index) =>
      subjectRow('abc'.charAt(index), 'abc'.charAt(index), { lecture_hours }),
    );
    const rows = classRows({ subjects, marks: marks('a', 'present', 1) }, input());
    expect(rows.map(({ summary }) => summary.lecturesLeft)).toEqual([39, null, null]);
  });

  it('ATT-F-010 ATT-F-011 carry the day’s own mark, with its ×2', () => {
    const subjects = ['none', 'one', 'two'].map((id) => subjectRow(id, id));
    const day = (subjectId: string, status: DayMark['status'], sessions: 1 | 2): DayMark => ({
      subject_id: subjectId,
      date: DATE,
      status,
      sessions,
    });
    const rows = classRows(
      {
        subjects,
        marks: [
          { ...day('none', 'present', 2), date: '2026-09-14' },
          day('one', 'absent', 1),
          day('two', 'present', 2),
        ],
      },
      input(),
    );
    expect(Object.fromEntries(rows.map(({ id, mark }) => [id, mark]))).toEqual({
      none: null,
      one: { status: 'absent', sessions: 1 },
      two: { status: 'present', sessions: 2 },
    });
  });

  it('ATT-302 a row whose press found its subject archived keeps its place and its numbers', () => {
    const subjects = [
      subjectRow('a', 'Algebra'),
      subjectRow('b', 'Biology'),
      subjectRow('c', 'Chemistry'),
    ];
    const all = marks('b', 'present', 3);
    const [, biology] = classRows({ subjects, marks: all }, input());
    const refused = biology ? [biology] : [];
    const names = (rows: { name: string; archived: boolean }[]) =>
      rows.map(({ name, archived }) => [name, archived]);
    // Not known here yet: it is still one of the term's.
    const before = classRows({ subjects, marks: all }, { ...input(), refused });
    expect(names(before)).toEqual([
      ['Algebra', false],
      ['Biology', false],
      ['Chemistry', false],
    ]);
    const left = subjects.filter(({ id }) => id !== 'b');
    const after = classRows({ subjects: left, marks: [] }, { ...input(), refused });
    expect(names(after)).toEqual([
      ['Algebra', false],
      ['Biology', true],
      ['Chemistry', false],
    ]);
    expect(after[1]?.summary.percent).toBe(100);
  });

  it('8.4 are in class order on a day with classes, once each, and the others are folded', () => {
    const subjects = ['Algebra', 'Biology', 'Chemistry', 'Drawing'].map((name) =>
      subjectRow(name.charAt(0).toLowerCase(), name),
    );
    const classes = [
      at('c', '09:00', '10:00'),
      at('a', '10:00', '11:00'),
      at('c', '14:00', '15:00'),
    ];
    const names = ({ listed, folded }: ReturnType<typeof dayRows>) => ({
      listed: listed.map((row) => [row.name, row.classes.map(({ startsAt }) => startsAt)]),
      folded: folded.map((row) => row.name),
    });
    const before = dayRows({ subjects, marks: [] }, { ...input(), classes });
    expect(names(before)).toEqual({
      listed: [
        ['Chemistry', ['09:00', '14:00']],
        ['Algebra', ['10:00']],
      ],
      folded: ['Biology', 'Drawing'],
    });

    // ATT-302: one that a press found archived has left the timetable with its classes, or is about
    // to, but its row stands where it stood.
    const refused = before.listed.slice(0, 1);
    const left = { subjects: subjects.filter(({ id }) => id !== 'c'), marks: [] };
    for (const now of [classes, classes.slice(1, 2)]) {
      const after = dayRows(left, { ...input(), classes: now, refused });
      expect(names(after)).toEqual(names(before));
      expect(after.listed.map((row) => row.archived)).toEqual([true, false]);
    }
  });

  it('PERF-N-016 a mark leaves the other subjects’ numbers the same objects', () => {
    const subjects = [subjectRow('a', 'Algebra'), subjectRow('b', 'Biology')];
    const before = marks('a', 'present', 3).concat(marks('b', 'present', 3));
    const options = input();
    const first = classRows({ subjects, marks: before }, options);
    const second = classRows(
      { subjects, marks: [...before, ...marks('b', 'absent', 1, 9)] },
      options,
    );
    expect(second[0]?.summary).toBe(first[0]?.summary);
    expect(second[1]?.summary).not.toBe(first[1]?.summary);
  });
});
