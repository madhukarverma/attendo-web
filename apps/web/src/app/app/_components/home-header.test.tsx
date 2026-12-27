// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en.json';
import { academic, student } from '../../../test/classes';
import { HomeHeader } from './home-header';

// Spec 8.3, HOME-F-001 and HOME-F-003: the greeting with the nickname, the date and the weekend's
// line, by the college's clock, which moves on with the page open.

vi.mock('../../../features/academics', () => import('../../../test/classes'));

const copy = { greetings: messages.home.greeting, weekend: messages.attendance.classes.weekend };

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
    render(<HomeHeader copy={copy} />);
    expect(lines()).toEqual([greeting, expect.stringMatching(/^Tue, 15 Sept?$/u)]);
    expect(document.querySelector('time')?.dateTime).toBe('2026-09-15');
  });

  it('HOME-F-001 5.3 a long name is a nickname', () => {
    academic.data = student({ displayName: 'Alexandra Fernandes' });
    render(<HomeHeader copy={copy} />);
    expect(heading().textContent).toBe('Good morning, Alex');
  });

  it('HOME-F-001 noon comes while the page is open', () => {
    on('2026-09-15T11:59:30');
    render(<HomeHeader copy={copy} />);
    expect(heading().textContent).toBe('Good morning, Asha Rao');
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(heading().textContent).toBe('Good afternoon, Asha Rao');
  });

  it('HOME-F-003 5.5 the weekend has its line, from its first minute', () => {
    on('2026-09-18T23:59:30');
    render(<HomeHeader copy={copy} />);
    expect(lines()).toEqual(['Hi, Asha Rao', expect.stringMatching(/^Fri, 18 Sept?$/u)]);
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(lines()).toEqual([
      'Hi, Asha Rao',
      expect.stringMatching(/^Sat, 19 Sept?$/u),
      "It's the weekend. No classes today.",
    ]);
  });

  it('HOME-U-001 PERF-N-001 says "Hi" until the student is known, and then goes on from there', () => {
    academic.data = { state: 'loading' };
    const { rerender } = render(<HomeHeader copy={copy} />);
    const first = heading();
    expect(lines()).toEqual(['Hi', '']);
    academic.data = student();
    rerender(<HomeHeader copy={copy} />);
    // The same element, whose words changed: Chrome takes one that comes later for the page's own
    // main content.
    expect(heading()).toBe(first);
    expect(first.textContent).toBe('Good morning, Asha Rao');
  });

  it('HOME-F-001 without a college it only greets, and without the student it says "Hi"', () => {
    const { value } = student();
    academic.data = { state: 'ready', value: { ...value, college: null } };
    const { rerender } = render(<HomeHeader copy={copy} />);
    expect(lines()).toEqual(['Hi, Asha Rao', '']);
    academic.data = { state: 'failed', retry: vi.fn() };
    rerender(<HomeHeader copy={copy} />);
    expect(lines()).toEqual(['Hi', '']);
  });
});
