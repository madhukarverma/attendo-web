import { describe, expect, it } from 'vitest';
import { julyCalendar } from '../test-support/seed';
import { upcomingExams } from './upcoming';

const titles = (today: string, days?: number) =>
  upcomingExams(julyCalendar, today, days).map(({ event, startsInDays }) => [
    event.title,
    startsInDays,
  ]);

describe('HOME-F-002 Exams card: exams and deadlines in the next 14 days', () => {
  it('HOME-F-002 at the test clock only the 1st Assessment is near', () => {
    expect(titles('2026-09-15')).toEqual([['1st Assessment', 1]]);
  });

  it('HOME-F-002 keeps a running exam, at 0 days, and includes day 14', () => {
    expect(titles('2026-09-17')).toEqual([
      ['1st Assessment', 0],
      ['Last date for II CCM', 14],
    ]);
  });

  it('HOME-F-002 sorts by start date and leaves out holidays and events', () => {
    expect(titles('2026-11-26')).toEqual([
      ['Compilation of attendance & display of prevention list', 0],
      ['Submission of student feedback', 1],
      ['Final assessment for laboratory courses', 5],
      ['Final assessment for theory courses', 8],
    ]);
  });

  it('HOME-F-002 honours a shorter window', () => {
    expect(titles('2026-11-26', 2)).toEqual([
      ['Compilation of attendance & display of prevention list', 0],
      ['Submission of student feedback', 1],
    ]);
  });

  it('HOME-F-002 puts an exam before a deadline on the same day', () => {
    const events = [
      {
        id: 'd',
        kind: 'deadline' as const,
        startsOn: '2026-10-08',
        endsOn: '2026-10-08',
        title: 'Form',
        source: 'personal' as const,
      },
      {
        id: 'e',
        kind: 'exam' as const,
        startsOn: '2026-10-08',
        endsOn: '2026-10-08',
        title: 'Quiz',
        source: 'personal' as const,
      },
    ];
    expect(upcomingExams(events, '2026-10-06').map(({ event }) => event.id)).toEqual(['e', 'd']);
  });
});
