import { describe, expect, test } from 'vitest';
import { own, semesterOne } from '../test-fixtures/calendar';
import { upcomingExams } from './upcoming';

const card = (today: string) =>
  upcomingExams(semesterOne, today).map(({ event, inDays }) => [event.title, inDays]);

describe('HOME-F-002 the exams and deadlines of the next 14 days', () => {
  test('HOME-F-002 those ahead, up to 14 days', () => {
    expect(card('2026-09-15')).toEqual([['1st Assessment', 1]]);
    expect(card('2026-09-16')).toEqual([['1st Assessment', 0]]);
    expect(card('2026-09-17')).toEqual([
      ['1st Assessment', 0],
      ['Last date for II CCM', 14],
    ]);
  });

  test('HOME-F-002 what runs already stays until its last day', () => {
    expect(card('2026-09-18')[0]).toEqual(['1st Assessment', 0]);
    expect(card('2026-09-19')).toEqual([['Last date for II CCM', 12]]);
  });

  test('HOME-F-002 by their start, without holidays and other events', () => {
    expect(card('2026-11-23')).toEqual([
      ['Compilation of attendance & display of prevention list', 3],
      ['Submission of student feedback', 4],
      ['Final assessment for laboratory courses', 8],
      ['Final assessment for theory courses', 11],
    ]);
  });

  test("HOME-F-002 the student's own among them, an exam before a deadline of the same day", () => {
    const events = [
      own('deadline', 'Form', '2026-10-08'),
      own('exam', 'Quiz', '2026-10-08'),
      own('event', 'Talk', '2026-10-08'),
      ...semesterOne,
    ];
    expect(upcomingExams(events, '2026-10-06').map(({ event }) => event.title)).toEqual([
      'Quiz',
      'Form',
    ]);
  });
});
