// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  calendar,
  classesScreen,
  collegeEvent,
  device,
  DSA,
  givenClasses,
  leaveClasses,
  MATHS,
  openClasses,
  OS,
  pulled,
  weekly,
} from '../../../test/classes';
import { past } from '../../../test/subject-row';

// Spec 8.4 and 5.5 for a student with a timetable (Stage 3): the day's subjects in class order with
// their times, the others folded, Swipe asking for the day's alone, and the strip of days with
// what the calendar has on them. The student, their days and the device are stand-ins
// (test/classes.tsx); integration/student-days.test.ts has the real ones.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('next/navigation', () => import('../../../test/address'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../calendar', () => import('../../../test/classes'));
vi.mock('../mark-store', () => import('../../../test/classes'));

const MONDAY = '2026-09-14';

// Before the first test, whose 5 seconds this could take on a busy computer.
beforeAll(() => Promise.all([import('./classes'), import('./swipe')]), 30_000);
beforeEach(() => {
  givenClasses();
  device.term = { subjects: [DSA, MATHS, OS], marks: past('dsa', 3, 4) };
  // Today is a Tuesday: OS in the morning and again after DSA; Maths is on Mondays.
  calendar.days = {
    ...calendar.days,
    slots: [
      weekly(OS, 2, '09:00', '09:50'),
      weekly(DSA, 2, '10:00', '10:50'),
      weekly(OS, 2, '14:00', '15:40'),
      weekly(MATHS, 1, '09:00', '09:50'),
    ],
  };
});
afterEach(leaveClasses);

const names = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
const card = (short: string) =>
  within(screen.getByRole('heading', { level: 2, name: short }).closest('li') ?? document.body);
const press = (button: HTMLElement) => userEvent.setup().click(button);
const fold = () => screen.getByRole('button', { name: /^Not on /u });
const day = (name: RegExp) => screen.getByRole<HTMLInputElement>('radio', { name });

describe('8.4 the list on a day with classes', () => {
  it('8.4 has the day’s subjects in class order with their times, and the others folded', async () => {
    await openClasses();
    expect(names()).toEqual(['OS', 'DSA']);
    const times = card('OS')
      .getByText(/ [AP]M/u)
      .textContent.replaceAll('\u00A0', ' ');
    expect(times).toBe('9:00 AM to 9:50 AM and 2:00 PM to 3:40 PM');
    expect(fold().textContent).toBe("Not on today's timetable (1)");
    expect(fold().ariaExpanded).toBe('false');
    await press(fold());
    expect(fold().ariaExpanded).toBe('true');
    expect(names()).toEqual(['OS', 'DSA', 'Maths']);
    expect(card('Maths').queryByText(/ [AP]M/u)).toBeNull();
    await press(fold());
    expect(names()).toEqual(['OS', 'DSA']);

    await press(day(/^Mon, 14 Sep/u));
    expect(names()).toEqual(['Maths']);
    expect(fold().textContent).toBe("Not on this day's timetable (2)");
  });

  it('8.4 a mark in the fold keeps it open, also once it is cleared, until the student closes it', async () => {
    device.term = {
      subjects: [DSA, MATHS, OS],
      marks: [{ subject_id: 'maths', date: '2026-09-15', status: 'present', sessions: 1 }],
    };
    await openClasses();
    expect(names()).toEqual(['OS', 'DSA', 'Maths']);
    await press(card('Maths').getByRole('button', { name: 'Present' }));
    await waitFor(() => {
      expect(device.term?.marks).toEqual([]);
    });
    expect(names()).toEqual(['OS', 'DSA', 'Maths']);
    await press(fold());
    expect(names()).toEqual(['OS', 'DSA']);
    // After another day it is as it would have opened.
    await press(day(/^Mon, 14 Sep/u));
    await press(day(/, today/u));
    expect(fold().ariaExpanded).toBe('false');
  });

  it('5.5 8.4 on a day off nothing is folded: every subject, A to Z', async () => {
    calendar.days = {
      ...calendar.days,
      events: [collegeEvent('holiday', 'Milad-un-Nabi', '2026-09-15')],
    };
    await openClasses();
    expect(names()).toEqual(['DSA', 'Maths', 'OS']);
    expect(screen.queryByRole('button', { name: /^Not on /u })).toBeNull();
    expect(screen.queryByText(/ [AP]M/u)).toBeNull();
  });

  it('PERF-N-001 waits for the timetable too, which is on the device: no card changes its place', async () => {
    calendar.asked = true;
    const { rerender } = render(await classesScreen());
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    calendar.asked = false;
    rerender(await classesScreen());
    pulled(device.term ?? { subjects: [], marks: [] });
    expect(names()).toEqual(['OS', 'DSA']);
  });
});

describe('8.4 5.5 the strip of days', () => {
  it('8.4 5.5 names a day’s events, tints it when it is off, and marks up to three kinds', async () => {
    calendar.days = {
      ...calendar.days,
      events: [
        collegeEvent('holiday', 'Ganesh Chaturthi', MONDAY),
        collegeEvent('exam', 'Cycle Test 1', '2026-09-16', '2026-09-18'),
        collegeEvent('event', 'Pragyan', '2026-09-17'),
        collegeEvent('deadline', 'Fee payment', '2026-09-17'),
        collegeEvent('event', 'Hackathon', '2026-09-17'),
        collegeEvent('classes_end', 'Classes end', '2026-09-17'),
        // After the semester, whose last day the strip then has.
        collegeEvent('exam', 'End semester exam', '2026-12-18'),
      ],
    };
    device.term = {
      subjects: [DSA],
      marks: [{ subject_id: 'dsa', date: MONDAY, status: 'present', sessions: 1 }],
    };
    await openClasses();
    const seen = (radio: HTMLElement) => {
      const label = radio.closest('label');
      return {
        tint: /ui-day-tint--(\w+)/u.exec(label?.className ?? '')?.[1] ?? null,
        marks: [...(label?.querySelectorAll('.ui-day-mark') ?? [])].map(
          (mark) => /ui-day-mark--(\w+)/u.exec(mark.getAttribute('class') ?? '')?.[1],
        ),
      };
    };
    const holiday = day(/^Mon, 14 Sept?, Ganesh Chaturthi, marked$/u);
    expect(seen(holiday)).toEqual({ tint: 'holiday', marks: ['holiday'] });
    expect(seen(day(/^Sat, 12 Sept?$/u))).toEqual({ tint: 'weekend', marks: [] });
    // Its events don't take its classes away.
    const full = day(
      /^Thu, 17 Sept?, Cycle Test 1, Classes end, Hackathon, Pragyan, Fee payment$/u,
    );
    expect(seen(full)).toEqual({ tint: null, marks: ['exam', 'classes_end', 'event'] });
    // The chosen day is filled, and its marks take its text's colour.
    await press(holiday);
    const chosen = day(/^Mon, 14 Sept?, Ganesh/u);
    expect(seen(chosen)).toEqual({ tint: null, marks: ['holiday'] });
    expect(chosen.closest('label')?.querySelector('.ui-day-mark.text-inherit')).not.toBeNull();
    expect(screen.getAllByRole('radio', { name: /Dec/u }).at(-1)?.ariaLabel).toMatch(
      /^Fri, 18 Dec/u,
    );
  });
});

describe('ATT-F-020 Swipe on a day with classes', () => {
  const inFront = () =>
    document.querySelector('.ui-swipe__card:not([inert]) h2')?.textContent ?? null;
  const swipe = async (name: string) => {
    await press(within(screen.getByRole('main')).getByRole('button', { name }));
  };

  it('ATT-F-020 asks for the day’s subjects alone, in class order, and says when they are marked', async () => {
    await openClasses('?mode=swipe');
    await waitFor(() => {
      expect(inFront()).toBe('OS');
    });
    // A subject with two classes has one card, and is never counted twice by itself (clarification b).
    expect(document.querySelector('.ui-swipe__card:not([inert])')?.textContent).toContain('2:00');
    await swipe('Present');
    expect(inFront()).toBe('DSA');
    await swipe('Absent');
    expect(inFront()).toBeNull();
    expect(screen.getByRole('heading', { level: 2, name: 'All caught up!' })).toBeTruthy();
    expect(screen.getByText(/^Every class on .+'s timetable is marked\.$/u)).toBeTruthy();
    expect(device.term?.marks.filter(({ date }) => date === '2026-09-15')).toEqual([
      { subject_id: 'os', date: '2026-09-15', status: 'present', sessions: 1 },
      { subject_id: 'dsa', date: '2026-09-15', status: 'absent', sessions: 1 },
    ]);
  });

  it('ATT-F-030 one of the others joins the cards when "Undo" takes its mark back', async () => {
    await openClasses();
    await press(fold());
    await press(card('Maths').getByRole('button', { name: 'Present' }));
    await screen.findByText('Marked Maths present');
    await press(day(/^Swipe$/u));
    await waitFor(() => {
      expect(inFront()).toBe('OS');
    });
    await swipe('Undo');
    expect(inFront()).toBe('Maths');
    await swipe('No class');
    expect(inFront()).toBe('OS');
  });

  it('ATT-F-020 on a day without classes it asks for every subject', async () => {
    await openClasses('?mode=swipe&date=2026-09-12');
    await waitFor(() => {
      expect(inFront()).toBe('DSA');
    });
    for (const _ of [DSA, MATHS, OS]) await swipe('No class');
    expect(screen.getByText(/^Every subject is marked for Sat, 12 Sept?\.$/u)).toBeTruthy();
  });
});
