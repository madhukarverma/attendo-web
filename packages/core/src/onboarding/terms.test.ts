import { describe, expect, test } from 'vitest';
import { availableSemesters, termForSemester } from './terms.ts';
import { terms } from '../test-fixtures/nitt.ts';
import type { TermRecord } from '../academics/types.ts';

const draft: TermRecord = {
  id: 'term-draft-3',
  programmeId: 'prog-mca',
  session: '2026-09',
  semesterNumber: 3,
  startsOn: '2027-07-15',
  endsOn: '2027-11-30',
  status: 'draft',
};

describe('availableSemesters', () => {
  test('ONB-F-002 lists semesters that have a published term, in order', () => {
    expect(availableSemesters([...terms, draft])).toEqual([1, 2]);
  });

  test('ONB-F-002 lists a semester once even with several terms', () => {
    const later: TermRecord = {
      ...draft,
      id: 'term-2027-07-1',
      semesterNumber: 1,
      status: 'published',
    };
    expect(availableSemesters([later, ...terms])).toEqual([1, 2]);
  });

  test('ONB-F-002 is empty without published terms', () => {
    expect(availableSemesters([draft])).toEqual([]);
  });
});

describe('termForSemester', () => {
  test('ONB-F-002 picks the term whose dates contain today (test clock 2026-09-15)', () => {
    expect(termForSemester(terms, 1, '2026-09-15')?.id).toBe('term-2026-07-1');
  });

  test('ONB-F-002 counts the first and last day as inside the term', () => {
    expect(termForSemester(terms, 1, '2026-08-13')?.id).toBe('term-2026-07-1');
    expect(termForSemester(terms, 1, '2026-12-17')?.id).toBe('term-2026-07-1');
  });

  test('ONB-F-002 picks the next term when none contains today', () => {
    expect(termForSemester(terms, 2, '2026-09-15')?.id).toBe('term-2027-01-2');
    expect(termForSemester(terms, 2, '2026-12-20')?.id).toBe('term-2027-01-2');
  });

  test('ONB-F-002 picks the earliest of several upcoming terms', () => {
    const later: TermRecord = {
      id: 'term-2028-01-2',
      programmeId: 'prog-mca',
      session: '2028-01',
      semesterNumber: 2,
      startsOn: '2028-01-03',
      endsOn: '2028-05-12',
      status: 'published',
    };
    expect(termForSemester([later, ...terms], 2, '2026-09-15')?.id).toBe('term-2027-01-2');
    expect(termForSemester([...terms, later], 2, '2026-09-15')?.id).toBe('term-2027-01-2');
  });

  test('ONB-F-002 falls back to the latest ended term for a late joiner', () => {
    expect(termForSemester(terms, 1, '2026-12-20')?.id).toBe('term-2026-07-1');
    const older: TermRecord = {
      id: 'term-2025-07-1',
      programmeId: 'prog-mca',
      session: '2025-07',
      semesterNumber: 1,
      startsOn: '2025-08-13',
      endsOn: '2025-12-17',
      status: 'published',
    };
    expect(termForSemester([older, ...terms], 1, '2027-06-01')?.id).toBe('term-2026-07-1');
    expect(termForSemester([...terms, older], 1, '2027-06-01')?.id).toBe('term-2026-07-1');
  });

  test('ONB-F-002 prefers the latest-starting term when two contain today', () => {
    const overlap: TermRecord = {
      id: 'term-overlap-1',
      programmeId: 'prog-mca',
      session: '2026-09',
      semesterNumber: 1,
      startsOn: '2026-09-01',
      endsOn: '2026-10-01',
      status: 'published',
    };
    expect(termForSemester([overlap, ...terms], 1, '2026-09-15')?.id).toBe('term-overlap-1');
    expect(termForSemester([...terms, overlap], 1, '2026-09-15')?.id).toBe('term-overlap-1');
  });

  test('ONB-F-002 ignores draft terms and gives null when nothing is published', () => {
    expect(termForSemester([draft], 3, '2027-08-01')).toBeNull();
    expect(termForSemester(terms, 6, '2026-09-15')).toBeNull();
  });

  test('ONB-F-002 refuses a date that is not YYYY-MM-DD', () => {
    expect(() => termForSemester(terms, 1, '2026-09-15T09:00:00+05:30')).toThrow(RangeError);
    expect(() => termForSemester(terms, 1, '15/09/2026')).toThrow(RangeError);
  });
});
