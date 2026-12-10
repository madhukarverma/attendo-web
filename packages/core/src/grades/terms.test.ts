import { termsForResults, type TermSummary } from './terms';

const mca = 'programme-mca';
const terms: TermSummary[] = [
  { id: 'sem2', programmeId: mca, semesterNumber: 2, status: 'published' },
  { id: 'sem1', programmeId: mca, semesterNumber: 1, status: 'published' },
  { id: 'sem3', programmeId: mca, semesterNumber: 3, status: 'published' },
  { id: 'sem2-draft', programmeId: mca, semesterNumber: 2, status: 'draft' },
  { id: 'other-sem1', programmeId: 'programme-other', semesterNumber: 1, status: 'published' },
];

describe('GRD-F-003 past terms', () => {
  test('GRD-F-003 a Semester II student can enter Semester I and II results, earliest first', () => {
    expect(termsForResults(terms, 'sem2').map((term) => term.id)).toEqual(['sem1', 'sem2']);
  });

  test('GRD-F-003 a Semester I student sees only Semester I', () => {
    expect(termsForResults(terms, 'sem1').map((term) => term.id)).toEqual(['sem1']);
  });

  test('GRD-F-003 other programmes and draft terms are never offered', () => {
    const ids = termsForResults(terms, 'sem3').map((term) => term.id);
    expect(ids).toEqual(['sem1', 'sem2', 'sem3']);
    expect(ids).not.toContain('other-sem1');
    expect(ids).not.toContain('sem2-draft');
  });

  test('GRD-F-003 an unknown current term offers nothing', () => {
    expect(termsForResults(terms, 'missing')).toEqual([]);
  });
});
