import { expect, it } from 'vitest';
import { withMark, type TermMarks } from './term-marks';

// Spec 6.4: one mark for a subject and a day.

it("6.4 changes, adds and takes away one day's mark of one subject only", () => {
  const before = { subject_id: 'dsa', date: '2026-09-14', status: 'absent', sessions: 1 } as const;
  const own = { subject_id: 'dsa', date: '2026-09-15', status: 'present', sessions: 2 } as const;
  const other = { subject_id: 'os', date: '2026-09-15', status: 'cancelled', sessions: 1 } as const;
  const term: TermMarks = { subjects: [], marks: [before, own, other] };

  const place = { subjectId: 'dsa', date: '2026-09-15' };
  const absent = { status: 'absent', sessions: 1 } as const;
  const changed = withMark(term, place, absent);
  expect(changed.marks).toHaveLength(3);
  expect(changed.marks).toEqual(expect.arrayContaining([before, other, { ...own, ...absent }]));
  const added = withMark(term, { subjectId: 'os', date: '2026-09-14' }, absent);
  expect(added.marks).toEqual([...term.marks, { ...other, date: '2026-09-14', ...absent }]);
  expect(withMark(term, place, null).marks).toEqual([before, other]);
  // The term it started from is as it was.
  expect(term.marks).toEqual([before, own, other]);
});
