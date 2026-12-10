import { describe, expect, it } from 'vitest';
import { seedTerms } from '../test-support/seed';
import {
  nextTermFor,
  semesterMoveOffer,
  semesterMoveOfferedFrom,
  snoozeSemesterMove,
  subjectsToArchive,
  toRoman,
} from './semester-move';
import type { TermRecord } from './types';

const [semesterOne, semesterTwo] = seedTerms as [TermRecord, TermRecord];
const offer = (today: string, snoozedUntil?: string | null, terms: TermRecord[] = seedTerms) =>
  semesterMoveOffer({ terms, currentTermId: semesterOne.id, today, snoozedUntil });

describe('ACAD-F-002 moving to the next semester', () => {
  it('ACAD-F-002 finds the published Semester II term', () => {
    expect(nextTermFor(seedTerms, semesterOne)).toBe(semesterTwo);
    expect(nextTermFor(seedTerms, semesterTwo)).toBeNull();
    const draft = seedTerms.map((t) =>
      t === semesterTwo ? { ...t, status: 'draft' as const } : t,
    );
    expect(nextTermFor(draft, semesterOne)).toBeNull();
    const otherProgramme = { ...semesterTwo, id: 'x', programmeId: 'msc' };
    expect(nextTermFor([semesterOne, otherProgramme], semesterOne)).toBeNull();
  });

  it('ACAD-F-002 picks the earliest next term when several sessions have one', () => {
    const later = { ...semesterTwo, id: 'later', startsOn: '2027-07-07', endsOn: '2027-11-30' };
    expect(nextTermFor([semesterOne, later, semesterTwo], semesterOne)).toBe(semesterTwo);
  });

  it('ACAD-F-002 is offered from 18 Dec 2026 for MCA Semester I', () => {
    expect(semesterMoveOfferedFrom(semesterOne, semesterTwo)).toBe('2026-12-18');
    expect(offer('2026-12-17')).toBeNull();
    expect(offer('2026-12-18')).toEqual({ nextTerm: semesterTwo, offeredFrom: '2026-12-18' });
  });

  it('ACAD-F-002 is offered 14 days before the next term when that comes first', () => {
    const current = { ...semesterOne, endsOn: '2027-01-10' };
    const next = { ...semesterTwo, startsOn: '2027-01-15' };
    expect(semesterMoveOfferedFrom(current, next)).toBe('2027-01-01');
  });

  it('ACAD-F-002 "Later" hides the card for 3 days', () => {
    const until = snoozeSemesterMove('2026-12-18');
    expect(until).toBe('2026-12-21');
    expect(offer('2026-12-20', until)).toBeNull();
    expect(offer('2026-12-21', until)).not.toBeNull();
    expect(offer('2026-12-20', null)).not.toBeNull();
  });

  it('ACAD-F-002 is not offered without a current or next term', () => {
    expect(
      semesterMoveOffer({ terms: seedTerms, currentTermId: null, today: '2026-12-18' }),
    ).toBeNull();
    expect(
      semesterMoveOffer({ terms: seedTerms, currentTermId: semesterTwo.id, today: '2027-06-01' }),
    ).toBeNull();
  });

  it("ACAD-F-002 archives only the old term's active subjects, never deleting them", () => {
    const subjects = [
      { id: 'dsa', termId: semesterOne.id, archivedAt: null },
      { id: 'old', termId: semesterOne.id, archivedAt: '2026-10-01T00:00:00Z' },
      { id: 'own', termId: null, archivedAt: null },
      { id: 'next', termId: semesterTwo.id, archivedAt: null },
    ];
    expect(subjectsToArchive(subjects, semesterOne.id).map((s) => s.id)).toEqual(['dsa']);
  });

  it('ACAD-F-002 names semesters with Roman numerals', () => {
    expect([1, 2, 3, 4, 5, 6, 9, 14, 39].map(toRoman)).toEqual([
      'I',
      'II',
      'III',
      'IV',
      'V',
      'VI',
      'IX',
      'XIV',
      'XXXIX',
    ]);
    expect(() => toRoman(0)).toThrow(RangeError);
    expect(() => toRoman(40)).toThrow(RangeError);
    expect(() => toRoman(1.5)).toThrow(RangeError);
  });
});
