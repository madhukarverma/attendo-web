// @vitest-environment jsdom
import type { CalendarKind, IsoDate } from '@attendo/core';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { StudentEvent } from '../college-events';
import type { StudentCalendar } from '../hooks/use-student-days';
import { MascotLine } from './mascot-line';

// HOME-F-003: 5.5's words for each case of today. Which case it is, core decides (mascot-line.test.ts),
// and what the days hold is proved with the real data (integration/student-days.test.ts).

vi.mock('next-intl/server', () => import('../../../test/intl'));
const calendar = vi.hoisted(() => ({ soFar: null as StudentCalendar | null }));
vi.mock('../hooks/use-student-days', () => ({ useDaysSoFar: () => calendar.soFar }));

function event(kind: CalendarKind, title: string, startsOn: IsoDate, endsOn = startsOn) {
  return { id: title, kind, title, note: null, startsOn, endsOn, source: 'official' } as const;
}

/** The line on this day with these events, or null. */
async function lineOn(today: IsoDate, ...events: StudentEvent[]): Promise<string | null> {
  calendar.soFar = { today, days: { weekendDays: [6, 7], events, slots: [] } };
  render(await MascotLine());
  return screen.queryByRole('paragraph')?.textContent ?? null;
}

beforeEach(() => {
  calendar.soFar = null;
});
afterEach(cleanup);

describe('HOME-F-003 5.5 the line for today', () => {
  it.each<[string, StudentEvent, string]>([
    [
      'the first day of classes',
      event('classes_start', 'Commencement of class work', '2026-11-02'),
      'Classes start today. New semester, fresh streak.',
    ],
    [
      'the last one',
      event('classes_end', 'Closure of all class work', '2026-11-02'),
      'Last day of classes. Check every subject before the attendance list goes up.',
    ],
    ['a holiday', event('holiday', 'Diwali', '2026-11-02'), 'Diwali. No classes today.'],
    [
      'an exam of one day',
      event('exam', 'Quiz', '2026-11-02'),
      "Quiz. Deep breath, you've got this.",
    ],
    [
      'the second day of an exam',
      event('exam', '2nd Assessment', '2026-11-01', '2026-11-03'),
      "2nd Assessment (day 2 of 3). Deep breath, you've got this.",
    ],
    [
      'an event of one day',
      event('event', 'Hackathon', '2026-11-02'),
      'Hackathon. Have fun, and keep an eye on attendance.',
    ],
    [
      'the last day of a fest',
      event('event', 'Festember', '2026-10-31', '2026-11-02'),
      'Festember (day 3 of 3). Have fun, and keep an eye on attendance.',
    ],
    [
      'a deadline',
      event('deadline', 'Last date for III CCM', '2026-11-02'),
      'Reminder: last date for III CCM.',
    ],
    ['tomorrow', event('holiday', 'Diwali', '2026-11-03'), 'Heads up: Diwali tomorrow.'],
    ['in three days', event('holiday', 'Diwali', '2026-11-05'), 'Heads up: Diwali in 3 days.'],
  ])('5.5 says %s', async (_name, one, line) => {
    expect(await lineOn('2026-11-02', one)).toBe(line);
  });

  it('HOME-F-003 5.5 the weekend has one too, and a day without anything has none', async () => {
    expect(await lineOn('2026-11-07')).toBe("It's the weekend. No classes today.");
    cleanup();
    expect(await lineOn('2026-11-02')).toBeNull();
  });

  it('HOME-F-003 HOME-U-001 says nothing while the device is asked, then moves what is below it', async () => {
    const page = async () => (
      <main>
        <header>{await MascotLine()}</header>
        <section>Today&apos;s classes</section>
      </main>
    );
    const { rerender } = render(await page());
    expect(screen.queryByRole('paragraph')).toBeNull();
    calendar.soFar = {
      today: '2026-11-07',
      days: { weekendDays: [6, 7], events: [], slots: [] },
    };
    rerender(await page());
    expect(screen.getByRole('paragraph').textContent).toMatch(/weekend/u);
    // It slides (9.8): how far, a browser knows.
    expect(screen.getByText("Today's classes").style.transition).toContain('--motion-settle');
  });
});
