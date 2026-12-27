import { createSummaryMemo } from '@attendo/core';
import { describe, expect, it } from 'vitest';
import { cancelled, past, subjectRow } from '../../test/subject-row';
import { overview } from './overview';
import type { TermMarks } from './term-marks';

// Spec 8.3, HOME-F-002: the whole semester in the few numbers of Home's attendance card. What each
// of them means is core's (5.1, 9.2, 9.7).

const of = (term: TermMarks) => overview(term, { courses: [], summaryOf: createSummaryMemo() });

/** Subjects "a", "b" and so on, with these targets. */
const withTargets = (...targets: number[]) =>
  targets.map((target, index) =>
    subjectRow('abc'.charAt(index), 'Subject', { target_percent: target }),
  );

describe('HOME-F-002 how the semester stands', () => {
  it('HOME-F-002 5.1 counts every class held, whichever subject it was in', () => {
    const marks = [...past('a', 9, 10), ...past('b', 1, 4)];
    // 10 of 14. The subjects' own 90% and 25% would make 58%.
    expect(of({ subjects: withTargets(75, 75), marks }).percent).toBe(71);
  });

  it('HOME-F-002 9.2 never shows a target that isn’t met: with several, the highest', () => {
    // 41 of 55: 74.5%.
    const under = [...past('a', 19, 19), ...past('b', 19, 19), ...past('c', 3, 17)];
    expect(of({ subjects: withTargets(75, 75, 75), marks: under }).percent).toBe(74);
    // 43 of 54: 79.6%.
    const marks = [...past('a', 19, 19), ...past('b', 19, 19), ...past('c', 5, 16)];
    expect(of({ subjects: withTargets(75, 75, 75), marks }).percent).toBe(80);
    expect(of({ subjects: withTargets(75, 80, 75), marks }).percent).toBe(79);
  });

  it('HOME-F-002 5.1 9.7 begins with the first class held: "No class" is none', () => {
    const subjects = withTargets(75, 75);
    const nothing = { percent: 0, begun: false, mood: 'neutral', below: 0 };
    expect(of({ subjects, marks: [] })).toMatchObject(nothing);
    const noClass = cancelled(past('a', 1, 1));
    expect(of({ subjects, marks: noClass })).toMatchObject(nothing);
    const one = [...noClass, ...past('b', 1, 1)];
    expect(of({ subjects, marks: one })).toMatchObject({
      percent: 100,
      begun: true,
      mood: 'happy',
    });
  });

  it('HOME-F-002 9.7 counts the subjects below their target, and Pentose looks like the worst', () => {
    const subjects = withTargets(75, 75, 75);
    const [good, close, below] = [past('a', 9, 10), past('b', 3, 4), past('c', 1, 4)];
    expect(of({ subjects, marks: good })).toMatchObject({ mood: 'happy', subjects: 3, below: 0 });
    const oneClose = [...good, ...close];
    expect(of({ subjects, marks: oneClose })).toMatchObject({ mood: 'neutral', below: 0 });
    expect(of({ subjects, marks: [...oneClose, ...below] })).toMatchObject({
      mood: 'sad',
      below: 1,
    });
    const twoBelow = [...past('b', 0, 1), ...below];
    expect(of({ subjects, marks: twoBelow })).toMatchObject({ mood: 'sad', below: 2 });
  });

  it('HOME-F-002 names the target only when they all have it (Stage 2 D6)', () => {
    expect(of({ subjects: withTargets(80, 80), marks: [] }).target).toBe(80);
    expect(of({ subjects: withTargets(75, 80), marks: [] }).target).toBeNull();
    expect(of({ subjects: withTargets(80, 75), marks: [] }).target).toBeNull();
  });

  it('HOME-F-002 5.1 adds up the lectures left where the subject has lecture hours', () => {
    const left = (...hours: (number | null)[]) => {
      const subjects = hours.map((lecture_hours, index) =>
        subjectRow('abc'.charAt(index), 'Subject', { lecture_hours }),
      );
      return of({ subjects, marks: [...past('a', 3, 4), ...past('b', 1, 1)] }).lecturesLeft;
    };
    expect(left(40, 10, null)).toBe(36 + 9);
    expect(left(4, null, null)).toBe(0);
    expect(left(null, null)).toBeNull();
    // 0 planned is none planned, not none left.
    expect(left(0, null)).toBeNull();
  });
});
