// @vitest-environment jsdom
import type { CalendarKind, IsoDate } from '@attendo/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Loaded } from '../../../lib/loading';
import { academic, student } from '../../../test/classes';
import { collegeEventsQuery, type StudentEvent } from '../college-events';
import { MascotLine } from './mascot-line';

// HOME-F-003: 5.5's words for each case of today, by the college's clock. Which case it is, core
// decides (mascot-line.test.ts). What the server and the device have is put here by hand: where it
// comes from is integration/student-days.test.ts's.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
/** The device's answer about the timetable and the student's own events: none, unless a test asks. */
const device = vi.hoisted(() => ({ slots: {}, events: {} }));
vi.mock('../../timetable', () => ({
  useTimetable: vi.fn(),
  useTimetableSoFar: () => device.slots,
}));
vi.mock('../../../lib/sync/use-device-data', () => ({ useDeviceData: () => device.events }));
/** The server doesn't answer: a test has the college's events here already, or not at all. */
vi.mock('../event-data', () => ({ fetchCollegeEvents: () => new Promise(() => undefined) }));

const LOADING: Loaded<never> = { state: 'loading' };
const PLACE = { institutionId: 'nitt', programmeId: 'mca', term: { id: 'sem-1', semester: 1 } };

function event(kind: CalendarKind, title: string, startsOn: IsoDate, endsOn = startsOn) {
  return { id: title, kind, title, note: null, startsOn, endsOn, source: 'official' } as const;
}

/** A time in India. */
function on(time: string) {
  vi.setSystemTime(new Date(`${time}+05:30`));
}

/** Home, whose header has the line, with these events of the college's; null: not here yet. */
async function open(events: StudentEvent[] | null) {
  const client = new QueryClient();
  if (events !== null) {
    client.setQueryData(collegeEventsQuery('user-1', PLACE).queryKey, events);
  }
  const page = async () => (
    <QueryClientProvider client={client}>
      <main>
        <header>{await MascotLine()}</header>
        <section>Today&apos;s classes</section>
      </main>
    </QueryClientProvider>
  );
  const { rerender } = render(await page());
  return async () => {
    rerender(await page());
  };
}
const line = () => screen.queryByRole('paragraph')?.textContent ?? null;
const WEEKEND = "It's the weekend. No classes today.";

beforeEach(() => {
  vi.useFakeTimers();
  academic.data = student();
  device.slots = { state: 'ready', value: { subjects: [], classes: [] } };
  device.events = { state: 'ready', value: [] };
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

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
  ])('5.5 says %s', async (_name, one, words) => {
    on('2026-11-02T09:00:00');
    await open([one]);
    expect(line()).toBe(words);
  });

  it('HOME-F-003 5.5 the weekend has its line, from its first minute, and a day without anything none', async () => {
    on('2026-09-18T23:59:30');
    await open([]);
    expect(line()).toBeNull();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(line()).toBe(WEEKEND);
  });

  it('HOME-F-003 HOME-U-001 says nothing while the device is asked, then moves what is below it', async () => {
    on('2026-09-19T09:00:00');
    device.events = LOADING;
    const again = await open([]);
    expect(line()).toBeNull();
    device.events = { state: 'ready', value: [] };
    await again();
    expect(line()).toBe(WEEKEND);
    // By `slideBelow` (9.8), whose own tests say what moves; how far, a browser knows.
    expect(screen.getByText(WEEKEND).style.transition).toContain('--motion-enter');
  });

  it('HOME-F-003 never waits for a first pull or for the college’s events', async () => {
    on('2026-09-19T09:00:00');
    device.slots = { state: 'ready', value: null };
    await open([]);
    expect(line()).toBe(WEEKEND);
    cleanup();
    device.slots = { state: 'ready', value: { subjects: [], classes: [] } };
    await open(null);
    expect(line()).toBe(WEEKEND);
  });

  it('HOME-F-003 5.5 the student’s own holiday counts like the college’s', async () => {
    on('2026-11-02T09:00:00');
    const row = { id: 'own', title: 'Trip home', note: null, kind: 'holiday' };
    const days = { starts_on: '2026-11-02', ends_on: '2026-11-03' };
    device.events = { state: 'ready', value: [{ ...row, ...days }] };
    await open([]);
    expect(line()).toBe('Trip home. No classes today.');
  });
});
