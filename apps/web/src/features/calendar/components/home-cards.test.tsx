// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Loaded } from '../../../lib/loading';
import { academic, collegeEvent, student, weekly } from '../../../test/classes';
import { subjectRow } from '../../../test/subject-row';
import type { StudentCalendar } from '../hooks/use-student-days';
import { ExamsCard, NextClassCard } from './home-cards';

// Home's "Next class" and "Exams" (spec 8.3, HOME-F-002): what each case of the day says, as the
// college's clock moves on. Which case it is, core decides; where the student's days come from is
// integration/student-days.test.ts's, and what the page does around the cards journey-home.spec.ts's.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('../../academics', () => import('../../../test/classes'));
const calendar = vi.hoisted(() => {
  const holder: { days: unknown } = { days: null };
  return holder;
});
vi.mock('../hooks/use-student-days', () => ({ useStudentDays: () => calendar.days }));

const DSA = subjectRow('dsa', 'DSA');
const OS = subjectRow('os', 'OS');
/** Tuesday's: DSA in B201, then OS nowhere in particular. */
const TUESDAY = [
  { ...weekly(DSA, 2, '10:00', '11:00'), room: 'B201' },
  weekly(OS, 2, '14:00', '14:50'),
];

const SEMESTER = [
  collegeEvent('classes_start', 'Commencement of class work', '2026-08-13'),
  collegeEvent('classes_end', 'Closure of all class work', '2026-11-25'),
];

/** The college's date, and the student's days with these classes and events. */
function days(today: string, change: Partial<StudentCalendar['days']> = {}) {
  const value = { today, days: { weekendDays: [6, 7], events: [], slots: TUESDAY, ...change } };
  calendar.days = { state: 'ready', value } satisfies Loaded<StudentCalendar>;
}

/** A time in India. */
function at(time: string) {
  vi.setSystemTime(new Date(`${time}+05:30`));
}

/** The card's text, a line for each of its parts. */
const says = () =>
  [...screen.getByRole('region').querySelectorAll('h2, p, a, li p')].map(
    ({ textContent }) => textContent,
  );
const link = () => screen.getByRole('link').getAttribute('href');

beforeEach(() => {
  vi.useFakeTimers();
  academic.data = student();
  days('2026-09-15');
  at('2026-09-15T09:00:00');
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('5.4 8.3 Home’s "Next class"', () => {
  /** The card, and its one line. */
  const open = async () => render(await NextClassCard());
  const line = () => says()[1];

  it('HOME-F-002 "Next" becomes "Now", then "Next" again, then "No more classes today"', async () => {
    at('2026-09-15T09:59:30');
    await open();
    expect(says()).toEqual(['Next class', 'Next: DSA at 10:00 AM in B201', 'Open timetable']);
    expect(link()).toBe('/app/timetable');
    const minutes = (count: number) => {
      act(() => {
        vi.advanceTimersByTime(count * 60_000);
      });
    };
    minutes(1);
    expect(line()).toBe('Now: DSA, B201, until 11:00 AM');
    minutes(59);
    expect(line()).toBe('Now: DSA, B201, until 11:00 AM');
    minutes(1);
    expect(line()).toBe('Next: OS at 2:00 PM');
    minutes(180);
    expect(line()).toBe('Now: OS, until 2:50 PM');
    minutes(50);
    expect(line()).toBe('No more classes today');
    expect(link()).toBe('/app/timetable');
  });

  it('HOME-F-002 goes by the college’s clock, not the phone’s', async () => {
    const { value } = student();
    if (!value.college) throw new Error('The made-up student has a college.');
    const college = { ...value.college, timezone: 'Asia/Tokyo' };
    academic.data = { state: 'ready', value: { ...value, college } };
    // 10:30 in Tokyo.
    at('2026-09-15T07:00:00');
    await open();
    expect(line()).toBe('Now: DSA, B201, until 11:00 AM');
  });

  it.each([
    [
      'a holiday',
      '2026-09-15',
      { events: [collegeEvent('holiday', 'Milad', '2026-09-15')] },
      'No classes today: Milad',
    ],
    ['a weekend', '2026-09-19', {}, 'Weekend'],
    ['a day off', '2026-09-16', {}, 'No classes today'],
    ['the first weeks', '2026-08-04', { events: SEMESTER }, "Classes haven't started yet"],
    ['the end', '2026-12-01', { events: SEMESTER }, 'Classes have ended'],
  ] satisfies [string, string, Partial<StudentCalendar['days']>, string][])(
    'HOME-F-002 clarification e: %s says why there is none',
    async (_, today, change, text) => {
      days(today, change);
      at(`${today}T09:00:00`);
      await open();
      expect(says()).toEqual(['Next class', text, 'Open timetable']);
    },
  );

  it('9.12 without a timetable it says what one is good for, and where to add a class', async () => {
    days('2026-09-15', { slots: [] });
    await open();
    expect(says()).toEqual([
      'Next class',
      "Add your weekly classes to see what's next.",
      'Add a class',
    ]);
    expect(link()).toBe('/app/timetable');
  });

  it('9.12 a student without a college yet sees the same', async () => {
    calendar.days = { state: 'ready', value: null };
    await open();
    expect(says().at(-1)).toBe('Add a class');
  });

  it('HOME-U-001 9.12 waits with a skeleton under its title; a failure can be tried again', async () => {
    calendar.days = { state: 'loading' };
    const { rerender } = await open();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Next class');
    expect(screen.getByTestId('next-class-skeleton')).toBeDefined();
    expect(screen.queryByRole('link')).toBeNull();

    vi.useRealTimers();
    const retry = vi.fn();
    calendar.days = { state: 'failed', retry };
    rerender(await NextClassCard());
    expect(screen.getByRole('alert').textContent).toContain('SYS-900');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
    // The button goes with its note, so the focus is where the answer will be.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2 }));
  });
});

describe('8.3 Home’s "Exams"', () => {
  const open = async () => render(await ExamsCard());

  it('HOME-F-002 clarification f: 14 days of exams and deadlines, the student’s own included', async () => {
    days('2026-09-15', {
      events: [
        collegeEvent('deadline', 'Too far', '2026-09-30'),
        { ...collegeEvent('exam', 'DSA quiz', '2026-09-16'), source: 'personal' },
        collegeEvent('exam', 'Assessment', '2026-09-14', '2026-09-17'),
        collegeEvent('event', 'Festember', '2026-09-20'),
        collegeEvent('deadline', 'Course registration', '2026-09-15'),
        collegeEvent('exam', 'Lab test', '2026-09-29'),
        collegeEvent('exam', 'Over', '2026-09-10', '2026-09-14'),
      ],
    });
    await open();
    expect(says()).toEqual([
      'Exams',
      ...['ExamOn now', 'Assessment', 'Mon, 14 Sept to Thu, 17 Sept'],
      ...['DeadlineToday', 'Course registration', 'Tue, 15 Sept'],
      ...['ExamTomorrow', 'DSA quiz', 'Wed, 16 Sept'],
      ...['ExamIn 14 days', 'Lab test', 'Tue, 29 Sept'],
      'Open calendar',
    ]);
    expect(link()).toBe('/app/calendar');
  });

  it('HOME-F-002 clarification f: with none, one line says so', async () => {
    await open();
    expect(says()).toEqual([
      'Exams',
      'No exams or deadlines in the next 14 days.',
      'Open calendar',
    ]);
  });
});
