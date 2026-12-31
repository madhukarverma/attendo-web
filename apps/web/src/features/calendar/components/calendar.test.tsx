// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Loaded } from '../../../lib/loading';
import { later } from '../../../test/later';
import type { StudentCalendar } from '../hooks/use-student-days';

// The calendar's page (8.5) where nothing is known yet, nothing can be read or saved, or what is
// typed is wrong. What it does when all is well is proved with the real device and server behind it
// (integration/calendar-screen.test.ts) and in real browsers (e2e/journey-calendar.spec.ts).

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
const known = vi.hoisted((): { calendar: Loaded<StudentCalendar | null> } => ({
  calendar: { state: 'loading' },
}));
vi.mock('../hooks/use-student-days', () => ({ useStudentDays: () => known.calendar }));
const store = vi.hoisted(() => ({
  addEvent: vi.fn(),
  editEvent: vi.fn(),
  deleteEvent: vi.fn(),
  restoreEvent: vi.fn(),
}));
vi.mock('../event-store', () => store);
/** The sheet's chunk. */
const chunk = vi.hoisted(() => ({ arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('./event-sheet', async (original) => {
  await chunk.arrival;
  return original();
});

const { Calendar } = await import('./calendar');
const { calendarCopy } = await import('./copy-server');
const { Toasts } = await import('../../../lib/toasts');
const copy = await calendarCopy();

const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const form = () => within(screen.getByRole('dialog'));

/** 15 Sep 2026, with an exam of the student's own. */
const CALENDAR: StudentCalendar = {
  today: '2026-09-15',
  days: {
    weekendDays: [6, 7],
    slots: [],
    events: [
      {
        id: 'quiz',
        title: 'Quiz',
        kind: 'exam',
        startsOn: '2026-09-15',
        endsOn: '2026-09-15',
        note: null,
        source: 'personal',
      },
    ],
  },
};

function open(calendar: Loaded<StudentCalendar | null> = { state: 'ready', value: CALENDAR }) {
  known.calendar = calendar;
  return render(
    <>
      <Calendar copy={copy} />
      <Toasts label="Messages" />
    </>,
  );
}

async function type(label: string, value: string) {
  const field = form().getByLabelText(label);
  await user.clear(field);
  if (value === '') return;
  await user.click(field);
  await user.paste(value);
}

// What the chunk brings, so that the first test doesn't wait for it.
beforeAll(async () => {
  await Promise.all([import('@attendo/ui/components/sheet'), import('./event-form')]);
}, 30_000);
beforeEach(() => {
  // Not in jsdom, where nothing moves.
  Element.prototype.getAnimations = () => [];
  window.history.replaceState(null, '', '/app/calendar');
  for (const mock of Object.values(store)) mock.mockReset();
});
afterEach(cleanup);

describe('9.12 the calendar’s states', () => {
  it('9.12 loads with its title there and the place of the month kept', () => {
    open({ state: 'loading' });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Calendar');
    expect(screen.getByTestId('calendar-skeleton').getAttribute('aria-busy')).toBe('true');
    expect(screen.queryByRole('grid')).toBeNull();
  });

  it('9.12 says that it couldn’t load, and asks again', async () => {
    const retry = vi.fn();
    open({ state: 'failed', retry });
    expect(screen.getByRole('alert').textContent).toContain('(SYS-900)');
    await user.click(button('Try again'));
    expect(retry).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('9.12 sends a student without a college to Settings', () => {
    open({ state: 'ready', value: null });
    expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('No college yet');
    expect(screen.getByRole('link', { name: 'Choose your college' }).getAttribute('href')).toBe(
      '/app/settings/academics',
    );
  });

  it('CAL-F-001 shows today for an address with no real date in it', () => {
    for (const date of ['2026-02-30', '1999-12-31', 'soon']) {
      window.history.replaceState(null, '', `/app/calendar?date=${date}`);
      const { unmount } = open();
      expect(screen.getByRole('region', { name: /^Today, Tue, 15 Sept?$/u })).toBeTruthy();
      unmount();
    }
  });
});

describe('CAL-F-002 an event’s form', () => {
  it('PERF-N-007 9.12 waits for the sheet’s chunk, and asks for it again', async () => {
    open();
    let arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(button('Edit Quiz'));
    expect(button('Edit Quiz').getAttribute('aria-busy')).toBe('true');
    expect(button('Add event').getAttribute('aria-busy')).not.toBe('true');
    arrival.fail(new Error('Failed to load a chunk'));
    const note = await screen.findByRole('alert');
    arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(button('Edit Quiz'));
    arrival.settle(undefined);
    await screen.findByRole('dialog', { name: 'Edit event' });
  });

  it('CAL-F-002 CAL-411 says at each field what is wrong with it, and saves nothing', async () => {
    open();
    await user.click(button('Add event'));
    await screen.findByRole('dialog', { name: 'New event' });
    const save = () => user.click(form().getByRole('button', { name: 'Save' }));
    const said = () => screen.getByRole('alert').textContent;
    await type('Start date', '');
    await type('End date', '0202-09-16');
    await type('Note (optional)', 'n'.repeat(501));
    await save();
    expect(said()).toBe(
      'Give the event a title. Choose a date. Choose a date from 2000 to 2099. Keep the note to 500 characters.',
    );
    expect(document.activeElement).toBe(form().getByLabelText('Title'));
    await type('Title', 'Viva');
    await type('Note (optional)', '');
    await type('Start date', '2026-09-16');
    await type('End date', '2026-09-15');
    await save();
    expect(said()).toBe('End date must be on or after the start date.');
    expect(form().getByLabelText('End date').getAttribute('aria-invalid')).toBe('true');
    // The start, moved past the end, takes it along, and what was wrong with it goes.
    await type('Start date', '2026-09-17');
    expect(form().getByLabelText<HTMLInputElement>('End date').value).toBe('2026-09-17');
    expect(form().getByLabelText('End date').getAttribute('aria-invalid')).not.toBe('true');
    expect(store.addEvent).not.toHaveBeenCalled();
  });

  it('CAL-F-002 keeps what was typed when the device can’t save or delete it, and says so', async () => {
    const full = new Error('QuotaExceededError');
    store.editEvent.mockRejectedValueOnce(full);
    store.deleteEvent.mockRejectedValueOnce(full);
    open();
    await user.click(button('Edit Quiz'));
    await screen.findByRole('dialog');
    await type('Title', 'Long quiz');
    await user.click(form().getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(form().getByRole('alert').textContent).toContain('(SYS-900)');
    });
    expect(form().getByLabelText<HTMLInputElement>('Title').value).toBe('Long quiz');
    await user.click(form().getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(form().getByRole('alert').textContent).toContain('(SYS-900)');
    });
    expect(store.deleteEvent).toHaveBeenCalledExactlyOnceWith('user-1', 'quiz');
  });

  it('CAL-F-002 offers "Undo" again when the device couldn’t bring the event back', async () => {
    store.deleteEvent.mockResolvedValue(undefined);
    store.restoreEvent
      .mockRejectedValueOnce(new Error('QuotaExceededError'))
      .mockResolvedValue({ starts_on: '2026-09-15', ends_on: '2026-09-15' });
    open();
    await user.click(button('Edit Quiz'));
    await screen.findByRole('dialog');
    await user.click(form().getByRole('button', { name: 'Delete' }));
    const first = await screen.findByRole('button', { name: 'Undo' });
    await user.click(first);
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    // The toast that was pressed leaves, and another one is there.
    await waitFor(() => {
      expect(first.isConnected).toBe(false);
    });
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    await waitFor(() => {
      expect(store.restoreEvent.mock.calls).toEqual([
        ['user-1', 'quiz'],
        ['user-1', 'quiz'],
      ]);
    });
    expect(store.addEvent).not.toHaveBeenCalled();
  });

  it('CAL-F-002 4.4.5 hears that the event is gone from this device when it saves', async () => {
    store.editEvent.mockResolvedValue(null);
    open();
    await user.click(button('Edit Quiz'));
    await screen.findByRole('dialog');
    await user.click(form().getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    await screen.findByText('Quiz was deleted in the meantime.');
    expect(screen.queryByText('Quiz saved.')).toBeNull();
    expect(document.activeElement).toBe(button('Edit Quiz'));
  });
});
