// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en.json';
import { academic, student } from '../../../test/classes';
import { HomeHeader } from './home-header';

// Spec 8.3, HOME-F-001: the greeting with the nickname and the date, by the college's clock, which
// moves on with the page open. The calendar's line below them is that module's (todays-line.test.tsx).

vi.mock('../../../features/academics', () => import('../../../test/classes'));

const TODAYS_LINE = 'Christmas. No classes today.';
const header = () => (
  <HomeHeader copy={{ greetings: messages.home.greeting }} todaysLine={<p>{TODAYS_LINE}</p>} />
);

/** A time in India. */
function on(time: string) {
  vi.setSystemTime(new Date(`${time}+05:30`));
}
const heading = () => screen.getByRole('heading', { level: 1 });
const lines = () => [...screen.getByRole('banner').children].map((line) => line.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  on('2026-09-15T09:00:00');
  academic.data = student();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('8.3 Home’s header', () => {
  it.each([
    ['04:59', 'Hi, Asha Rao'],
    ['05:00', 'Good morning, Asha Rao'],
    ['12:00', 'Good afternoon, Asha Rao'],
    ['17:00', 'Good evening, Asha Rao'],
    ['22:00', 'Hi, Asha Rao'],
  ])('HOME-F-001 at %s it says "%s", and the date', (time, greeting) => {
    on(`2026-09-15T${time}:00`);
    render(header());
    expect(lines()).toEqual([greeting, expect.stringMatching(/^Tue, 15 Sept?$/u), TODAYS_LINE]);
    expect(document.querySelector('time')?.dateTime).toBe('2026-09-15');
  });

  it('HOME-F-001 5.3 a long name is a nickname', () => {
    academic.data = student({ displayName: 'Alexandra Fernandes' });
    render(header());
    expect(heading().textContent).toBe('Good morning, Alex');
  });

  it('HOME-F-001 noon comes while the page is open', () => {
    on('2026-09-15T11:59:30');
    render(header());
    expect(heading().textContent).toBe('Good morning, Asha Rao');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(heading().textContent).toBe('Good afternoon, Asha Rao');
  });

  it('HOME-F-001 HOME-F-003 midnight comes too, and the calendar’s line stands below the date', () => {
    on('2026-09-18T23:59:30');
    render(header());
    expect(lines()).toEqual([
      'Hi, Asha Rao',
      expect.stringMatching(/^Fri, 18 Sept?$/u),
      TODAYS_LINE,
    ]);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(lines()).toEqual([
      'Hi, Asha Rao',
      expect.stringMatching(/^Sat, 19 Sept?$/u),
      TODAYS_LINE,
    ]);
  });

  it('HOME-U-001 PERF-N-001 says "Hi" until the student is known, and then goes on from there', () => {
    academic.data = { state: 'loading' };
    const { rerender } = render(header());
    const first = heading();
    expect(lines()).toEqual(['Hi', '', TODAYS_LINE]);
    academic.data = student();
    rerender(header());
    // The same element, whose words changed: Chrome takes one that comes later for the page's own
    // main content.
    expect(heading()).toBe(first);
    expect(first.textContent).toBe('Good morning, Asha Rao');
  });

  it('HOME-F-001 without a college it only greets, and without the student it says "Hi"', () => {
    const { value } = student();
    academic.data = { state: 'ready', value: { ...value, college: null } };
    const { rerender } = render(header());
    expect(lines()).toEqual(['Hi, Asha Rao', '', TODAYS_LINE]);
    academic.data = { state: 'failed', retry: vi.fn() };
    rerender(header());
    expect(lines()).toEqual(['Hi', '', TODAYS_LINE]);
  });
});
