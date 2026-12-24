import { describe, expect, it } from 'vitest';
import { markOn, withMark, type TermMarks } from './term-marks';

// Spec 6.4: one mark for a subject and a day.

const DSA = 'dsa';
const OS = 'os';
const term: TermMarks = {
  subjects: [],
  marks: [
    { subject_id: DSA, date: '2026-09-14', status: 'absent', sessions: 1 },
    { subject_id: DSA, date: '2026-09-15', status: 'present', sessions: 2 },
    { subject_id: OS, date: '2026-09-15', status: 'cancelled', sessions: 1 },
  ],
};

describe("6.4 a term's marks", () => {
  it('6.4 finds the mark of a subject on a day', () => {
    expect(markOn(term, { subjectId: DSA, date: '2026-09-15' })).toMatchObject({
      status: 'present',
      sessions: 2,
    });
    expect(markOn(term, { subjectId: OS, date: '2026-09-14' })).toBeNull();
  });

  it('6.4 changes, adds and takes away that one mark only', () => {
    const place = { subjectId: DSA, date: '2026-09-15' };
    const changed = withMark(term, place, { status: 'absent', sessions: 1 });
    expect(changed.marks).toHaveLength(3);
    expect(markOn(changed, place)).toMatchObject({ status: 'absent', sessions: 1 });
    const added = withMark(
      term,
      { subjectId: OS, date: '2026-09-14' },
      { status: 'present', sessions: 1 },
    );
    expect(added.marks).toHaveLength(4);
    const cleared = withMark(term, place, null);
    expect(cleared.marks).toEqual([term.marks[0], term.marks[2]]);
    // The term it started from is as it was.
    expect(term.marks).toHaveLength(3);
  });
});
