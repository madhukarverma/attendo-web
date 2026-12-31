import { createSummaryMemo } from '@attendo/core';
import { describe, expect, it, vi } from 'vitest';
import { subjectRow } from '../../../test/subject-row';
import { subjectNumbers } from '../class-rows';

// 5.1: the outlook in words, with sentences of its own where "of the X lectures left" doesn't read
// well.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../calendar', () => import('../../../test/classes'));

const { subjectCopy } = await import('./copy-server');
const { outlookText } = await import('./mark-text');
const { outlook } = await subjectCopy();

/** What the page says with this many classes attended and missed. */
function outlookAt(present: number, absent: number, lectureHours: number | null) {
  const marks = [
    ...Array.from({ length: present }, () => ({ status: 'present', sessions: 1 }) as const),
    ...Array.from({ length: absent }, () => ({ status: 'absent', sessions: 1 }) as const),
  ];
  const numbers = subjectNumbers(
    subjectRow('dsa', 'Data Structures', { lecture_hours: lectureHours }),
    marks,
    { courses: [], summaryOf: createSummaryMemo() },
  );
  return outlookText(numbers, outlook);
}

describe('5.1 the outlook of a subject', () => {
  it.each([
    [15, 5, 40, 'You can miss 5 of the 20 lectures left.'],
    [20, 10, 40, 'You can miss 0 of the 10 lectures left.'],
    [10, 10, 30, 'Even attending all 10 lectures left ends at 66.6%.'],
    [30, 9, 40, 'You can miss the last lecture.'],
    [29, 10, 40, "Don't miss the last lecture."],
    [28, 11, 40, 'Even attending the last lecture ends at 72.5%.'],
    [32, 8, 40, 'The planned lectures are over.'],
    [20, 20, 40, 'The planned lectures are over. You are at 50.0%.'],
    // More classes than were planned.
    [32, 10, 40, 'The planned lectures are over.'],
  ])('5.1 at %i present and %i absent of %i lectures', (present, absent, hours, text) => {
    expect(outlookAt(present, absent, hours)).toBe(text);
  });

  it('5.1 says nothing without lecture hours', () => {
    expect(outlookAt(15, 5, null)).toBeNull();
  });
});
