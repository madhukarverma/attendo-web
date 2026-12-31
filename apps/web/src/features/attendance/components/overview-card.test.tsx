// @vitest-environment jsdom
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  academic,
  calendar,
  collegeEvent,
  device,
  DSA,
  givenClasses,
  leaveClasses,
  MATHS,
  OS,
  pulled,
  student,
  TODAY,
  weekly,
} from '../../../test/classes';
import { cancelled, past } from '../../../test/subject-row';
import type { TermMarks } from '../term-marks';

// Spec 8.3, HOME-F-002: Home's attendance card in each of its states (9.12), in the words of
// messages/en.json. The student and the device are stand-ins (test/classes.tsx); its numbers are
// proved in overview.test.ts.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../calendar', () => import('../../../test/classes'));
vi.mock('../mark-store', () => import('../../../test/classes'));

// Before the first test, whose 5 seconds this could take on a busy computer.
beforeAll(() => import('./attendance-card'), 30_000);
beforeEach(givenClasses);
afterEach(leaveClasses);

async function cardElement() {
  const { AttendanceCard } = await import('./attendance-card');
  return AttendanceCard();
}

const card = () => screen.getByRole('region', { name: 'Attendance' });
const title = () => within(card()).getByRole('heading', { level: 2, name: 'Attendance' });
/** What it says below its title, from top to bottom. */
const lines = () => [...card().querySelectorAll('p, .ui-chip')].map((line) => line.textContent);
/** The status colour (9.2) that goes with its words. */
const chip = () => card().querySelector('.ui-chip')?.className;
const skeleton = () => screen.queryByTestId('overview-skeleton');
const mascot = () => screen.getByTestId('mascot').textContent;

/** Shows the card with this on the device, once it has been read. */
async function showCard(term: TermMarks) {
  device.term = term;
  render(await cardElement());
  await waitFor(() => {
    expect(skeleton()).toBeNull();
  });
}

const lectures = (lecture_hours: number | null) => ({ lecture_hours });

describe('8.3 Home’s attendance card', () => {
  it('HOME-F-002 9.7 says how the semester stands: the percent, the subjects and the lectures left', async () => {
    const subjects = [{ ...DSA, ...lectures(40) }, { ...MATHS, ...lectures(30) }, OS];
    await showCard({ subjects, marks: [...past('dsa', 9, 10), ...past('maths', 10, 10)] });
    expect(title()).toBeTruthy();
    expect(lines()).toEqual(['95%', 'All 3 subjects on track', '50 lectures left']);
    expect(chip()).toContain('bg-ok');
    expect(mascot()).toBe('pentose happy');
  });

  it.each([
    ['1 subject below 75%', [DSA, MATHS], past('dsa', 1, 4)],
    ['2 subjects below 75%', [DSA, MATHS], [...past('dsa', 1, 4), ...past('maths', 0, 1)]],
    // OS has a target of 80% (Stage 2 D6).
    ['1 subject below target', [DSA, OS], past('dsa', 1, 4)],
    ['2 subjects below target', [DSA, OS], [...past('dsa', 1, 4), ...past('os', 3, 4)]],
    ['1 subject below 80%', [OS], past('os', 3, 4)],
  ])('HOME-F-002 9.7 "%s", and Pentose is sad', async (said, subjects, marks) => {
    await showCard({ subjects, marks });
    expect(lines()[1]).toBe(said);
    expect(chip()).toContain('bg-bad');
    expect(mascot()).toBe('pentose sad');
  });

  it('HOME-F-002 with one subject it is "Your subject"', async () => {
    await showCard({ subjects: [DSA], marks: past('dsa', 4, 4) });
    expect(lines()).toEqual(['100%', 'Your subject is on track']);
  });

  it.each([
    [5, '1 lecture left'],
    [4, 'The planned lectures are over.'],
    [3, 'The planned lectures are over.'],
  ])('HOME-F-002 5.1 after 4 of %i lectures it says "%s"', async (hours, said) => {
    const subjects = [{ ...DSA, ...lectures(hours) }, MATHS];
    await showCard({ subjects, marks: past('dsa', 4, 4) });
    expect(lines()).toEqual(['100%', 'All 2 subjects on track', said]);
  });

  it.each([
    ['a mark', []],
    ['a class but "No class"', cancelled(past('dsa', 1, 1))],
  ])(
    'HOME-F-002 9.7 without %s it judges nothing, and neither does Pentose',
    async (_case, marks) => {
      await showCard({ subjects: [{ ...DSA, ...lectures(40) }, OS], marks });
      expect(lines()).toEqual(['0%', 'No attendance marked yet.', '40 lectures left']);
      expect(mascot()).toBe('pentose neutral');
    },
  );

  it.each([
    ['3 classes today, 2 marked', [2, 2, 2], []],
    ['1 class today, 0 marked', [1, 2, 1], []],
    ['No classes today: Milad-un-Nabi', [2], [collegeEvent('holiday', 'Milad-un-Nabi', TODAY)]],
    ['No classes today', [1], []],
  ])(
    'HOME-F-002 with a timetable it also says "%s"',
    async (said, [dsa = 1, maths = 1, again = 1], events) => {
      calendar.days = {
        ...calendar.days,
        events,
        slots: [
          weekly(DSA, dsa, '09:00', '09:50'),
          weekly(MATHS, maths, '10:00', '10:50'),
          // One mark is for both of its classes (clarification d).
          weekly(DSA, again, '14:00', '15:40'),
        ],
      };
      const today = { subject_id: 'dsa', date: TODAY, status: 'present', sessions: 1 } as const;
      await showCard({
        subjects: [{ ...DSA, ...lectures(40) }, MATHS],
        marks: [...past('dsa', 3, 3), today],
      });
      expect(lines()).toEqual(['100%', 'All 2 subjects on track', said, '36 lectures left']);
    },
  );

  it('4.4.4 HOME-F-002 a mark made in Classes, or on another device, shows at once', async () => {
    await showCard({ subjects: [DSA, MATHS], marks: past('dsa', 3, 3) });
    expect(lines()).toEqual(['100%', 'All 2 subjects on track']);
    pulled({ subjects: [DSA, MATHS], marks: past('dsa', 3, 5) });
    expect(lines()).toEqual(['60%', '1 subject below 75%']);
    expect(mascot()).toBe('pentose sad');
  });
});

describe('9.12 Home’s attendance card without its numbers', () => {
  it('HOME-U-001 PERF-N-001 it is there while they load, and only its words change', async () => {
    academic.data = { state: 'loading' };
    device.term = null;
    const { rerender } = render(await cardElement());
    const percent = within(card()).getByText('–%');
    // For the eye only: a screen reader hears that it loads.
    expect(percent.getAttribute('aria-hidden')).toBe('true');
    expect(within(card()).getByText('Loading').getAttribute('role')).toBe('status');
    expect(skeleton()?.getAttribute('aria-busy')).toBe('true');
    expect(mascot()).toBe('pentose neutral');
    const drawing = screen.getByTestId('mascot');

    academic.data = student();
    rerender(await cardElement());
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    // The device has nothing yet, but its first pull may bring something.
    expect(skeleton()).not.toBeNull();
    pulled({ subjects: [DSA], marks: past('dsa', 4, 4) });
    // The same elements: Chrome takes what comes later and larger for the page's main content.
    expect(percent.textContent).toBe('100%');
    expect(percent.hasAttribute('aria-hidden')).toBe(false);
    expect(screen.getByTestId('mascot')).toBe(drawing);
    expect(skeleton()).toBeNull();
    expect(screen.queryByText('Loading')).toBeNull();
  });

  it('HOME-F-002 PERF-N-001 it waits for the timetable too, and today’s line comes with the rest', async () => {
    calendar.asked = true;
    calendar.days = { ...calendar.days, slots: [weekly(DSA, 2, '09:00', '09:50')] };
    device.term = { subjects: [DSA], marks: past('dsa', 4, 4) };
    const { rerender } = render(await cardElement());
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(skeleton()).not.toBeNull();
    calendar.asked = false;
    rerender(await cardElement());
    await waitFor(() => {
      expect(lines()).toEqual(['100%', 'Your subject is on track', '1 class today, 0 marked']);
    });
  });

  it.each([
    ['no subject this semester', () => (device.term = { subjects: [], marks: [] })],
    ['no semester chosen', () => (academic.data = student({ term: null }))],
    [
      'no college',
      () => (academic.data = { ...student(), value: { ...student().value, college: null } }),
    ],
  ])('9.12 with %s it offers to add some', async (_case, given) => {
    given();
    render(await cardElement());
    expect(await screen.findByRole('heading', { level: 3, name: 'No subjects yet' })).toBeTruthy();
    const action = within(card()).getByRole('link', { name: 'Add subjects' });
    expect(action.getAttribute('href')).toBe('/app/settings/academics');
    expect(mascot()).toBe('pentose neutral');
    expect(screen.queryByText(/%/u)).toBeNull();
  });

  it('SYS-900 a device that can’t be read says so, and "Try again" reads it again', async () => {
    await showCard({ subjects: [DSA], marks: past('dsa', 4, 4) });
    act(() => {
      device.fail?.(new Error('read failed'));
    });
    expect(screen.getByRole('alert').textContent).toContain('(SYS-900)');
    expect(screen.queryByText(/%/u)).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    // The button went with its note: the focus is on the card, not lost.
    expect(document.activeElement).toBe(title());
    await waitFor(() => {
      expect(lines()).toEqual(['100%', 'Your subject is on track']);
    });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('SYS-900 a student that can’t be loaded has their own retry', async () => {
    const retry = vi.fn();
    academic.data = { state: 'failed', retry };
    render(await cardElement());
    const report = within(card()).getByRole('link', { name: 'Report this problem' });
    expect(report.getAttribute('href')).toBe('/help/errors/SYS-900');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
