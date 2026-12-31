import { describe, expect, it } from 'vitest';
import { terms as published } from '../test-fixtures/nitt';
import { semesterMoveOffer, semesterMovePutOff } from './semester-move';
import type { TermRecord } from './types';

const [semesterTwo, semesterOne] = published as [TermRecord, TermRecord];

function offer(today: string, terms = published) {
  return semesterMoveOffer({ terms, currentTermId: semesterOne.id, today });
}

describe('ACAD-F-002 moving to the next semester', () => {
  it('ACAD-F-002 is offered from 18 Dec 2026, the day after Semester I ends, and stays', () => {
    expect(offer('2026-12-17')).toBeNull();
    expect(offer('2026-12-18')).toBe(semesterTwo);
    expect(offer('2027-01-04')).toBe(semesterTwo);
    expect(offer('2027-06-01')).toBe(semesterTwo);
  });

  it('ACAD-F-002 is offered 14 days before the next term when that comes first', () => {
    const longer = { ...semesterOne, endsOn: '2027-01-02' };
    const terms = [longer, semesterTwo];
    expect(offer('2026-12-20', terms)).toBeNull();
    expect(offer('2026-12-21', terms)).toBe(semesterTwo);
  });

  it('ACAD-F-002 "Later" puts it off for 3 days', () => {
    expect(semesterMovePutOff('2026-12-30', '2026-12-30')).toBe(true);
    expect(semesterMovePutOff('2026-12-30', '2027-01-01')).toBe(true);
    expect(semesterMovePutOff('2026-12-30', '2027-01-02')).toBe(false);
  });

  it('ACAD-F-002 takes only a published term of the same programme', () => {
    const draft = { ...semesterTwo, status: 'draft' as const };
    const otherProgramme = { ...semesterTwo, programmeId: 'prog-msc' };
    for (const next of [draft, otherProgramme]) {
      expect(offer('2026-12-18', [semesterOne, next])).toBeNull();
    }
  });

  it('ACAD-F-002 takes the session that follows, not one of an earlier batch', () => {
    const lastYears = {
      ...semesterTwo,
      id: 'before',
      startsOn: '2026-01-05',
      endsOn: '2026-05-15',
    };
    const nextYears = { ...semesterTwo, id: 'after', startsOn: '2028-01-03', endsOn: '2028-05-12' };
    expect(offer('2026-12-18', [semesterOne, lastYears])).toBeNull();
    const terms = [semesterOne, nextYears, lastYears, semesterTwo];
    expect(offer('2026-12-18', terms)).toBe(semesterTwo);
  });

  it('ACAD-F-002 offers nothing after the last published semester, or without a term', () => {
    const none = { terms: published, today: '2027-06-01' };
    expect(semesterMoveOffer({ ...none, currentTermId: semesterTwo.id })).toBeNull();
    expect(semesterMoveOffer({ ...none, currentTermId: null })).toBeNull();
  });
});
