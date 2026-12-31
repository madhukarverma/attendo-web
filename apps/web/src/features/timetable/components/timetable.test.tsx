// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { academic, DSA, on, OS, student } from '../../../test/classes';
import { later } from '../../../test/later';
import type { TermSlots } from '../timetable-store';

// The weekly timetable (spec 8.5) while its data is on the way or can't be read or saved (9.12),
// and the day that a phone opens on. Typing a week in is the journey's
// (e2e/journey-timetable.spec.ts), and the student's other devices are
// integration/timetable-screen.test.ts's.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
const store = vi.hoisted(() => ({
  watchTermSlots: vi.fn(),
  addSlot: vi.fn(),
  editSlot: vi.fn(),
  deleteSlot: vi.fn(),
  restoreSlot: vi.fn(),
}));
vi.mock('../timetable-store', () => store);
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
/** The sheet's chunk. */
const chunk = vi.hoisted(() => ({ arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('./class-sheet', async (original) => {
  await chunk.arrival;
  return original();
});

const { TimetableScreen } = await import('./timetable-screen');
const { Toasts } = await import('../../../lib/toasts');

function slot(id: string, weekday: number, startsAt = '09:00', endsAt = '10:00') {
  return {
    id,
    user_id: 'user-1',
    subject_id: 'dsa',
    weekday,
    starts_at: startsAt,
    ends_at: endsAt,
    room: null,
    deleted_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
  };
}

const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const sheet = (title: string) => within(screen.getByRole('dialog', { name: title }));
const shownDay = () => screen.getByRole<HTMLInputElement>('radio', { checked: true }).value;
const FAILED = 'Something unexpected happened. (SYS-900)';

/** What the device tells the page of the term's classes, now and after each change. */
let tell: (term: TermSlots | null) => void;
let fail: (error: unknown) => void;

/** Opens the page on a device that has `term`; null: it doesn't know yet. */
async function open(term: TermSlots | null) {
  store.watchTermSlots.mockImplementation(
    (_user: string, _term: string, listener: typeof tell, onError: typeof fail) => {
      [tell, fail] = [listener, onError];
      listener(term);
      return () => undefined;
    },
  );
  render(
    <>
      {await TimetableScreen()}
      <Toasts label="Notifications" />
    </>,
  );
  await waitFor(() => {
    expect(store.watchTermSlots).toHaveBeenCalled();
  });
}

const withSlots = (...slots: TermSlots['slots']): TermSlots => ({ subjects: [DSA, OS], slots });

// What the chunks bring, so that the first test doesn't wait for them.
beforeAll(async () => {
  await Promise.all([import('@attendo/ui/components/sheet'), import('./class-form')]);
}, 30_000);
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  // A Tuesday.
  on('2026-09-15');
  // Not in jsdom, where nothing moves.
  Element.prototype.getAnimations = () => [];
  for (const mock of Object.values(store)) mock.mockReset();
  chunk.arrival = Promise.resolve();
  Object.assign(academic, { data: student(), asking: false });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('9.12 before there is a week', () => {
  it('9.12 HOME-U-001 shows its shape until the device knows, then the week', async () => {
    await open(null);
    expect(screen.getByTestId('timetable-skeleton')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Timetable');
    expect(screen.queryByText('No timetable yet')).toBeNull();
    act(() => {
      tell(withSlots(slot('one', 2)));
    });
    expect(button('DSA 9:00 AM to 10:00 AM')).toBeTruthy();
    expect(screen.queryByTestId('timetable-skeleton')).toBeNull();
  });

  it('9.12 SYS-900 what can’t be read says so, and is asked for again', async () => {
    await open(withSlots());
    act(() => {
      fail(new Error('The database is closed'));
    });
    const note = screen.getByRole('alert');
    expect(note.textContent).toContain(FAILED);
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(await screen.findByText('No timetable yet')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('9.12 without a subject there is nothing to add a class of', async () => {
    await open({ subjects: [], slots: [] });
    expect(screen.getByRole('heading', { name: 'No subjects yet' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add a class' })).toBeNull();
  });
});

describe('8.5 the week', () => {
  // First: once a chunk has come, it is there for good.
  it('PERF-N-007 SYS-900 the sheet’s chunk is asked for again when it doesn’t come', async () => {
    const arrival = later<unknown>();
    chunk.arrival = arrival.promise;
    await open(withSlots(slot('one', 1)));
    await user.click(button('Add a class'));
    expect(button('Add a class').getAttribute('aria-busy')).toBe('true');
    arrival.fail(new Error('Failed to load a chunk'));
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain(FAILED);
    chunk.arrival = Promise.resolve();
    await user.click(within(note).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('dialog', { name: 'Add a class' })).toBeTruthy();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(document.activeElement).toBe(button('Add a class'));
    });
  });

  it('TT-F-001 a phone opens on today, on the weekend too when it has a class', async () => {
    on('2026-09-19');
    await open(withSlots(slot('one', 6)));
    expect(shownDay()).toBe('6');
    // Its class goes, and its day with it.
    act(() => {
      tell(withSlots(slot('two', 3)));
    });
    expect(shownDay()).toBe('1');
  });

  it('TT-F-001 a phone stays on the day that was chosen, also when its class was deleted', async () => {
    const [one, two] = [slot('one', 4), slot('two', 5)];
    await open(withSlots(one, two));
    expect(shownDay()).toBe('2');
    await user.click(screen.getByRole('radio', { name: 'Thu' }));
    store.deleteSlot.mockImplementation(() => {
      tell(withSlots(two));
      return Promise.resolve();
    });
    await user.click(screen.getAllByRole('button', { name: /^DSA/u })[0] ?? document.body);
    await screen.findByRole('dialog');
    await user.click(sheet('Edit class').getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('DSA deleted')).toBeTruthy();
    expect(store.deleteSlot).toHaveBeenCalledExactlyOnceWith('user-1', 'one');
    expect(shownDay()).toBe('4');

    // It comes back, at the second try.
    store.restoreSlot.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await user.click(button('Undo'));
    expect((await screen.findByRole('alert')).textContent).toContain(FAILED);
    store.restoreSlot.mockImplementation(() => {
      tell(withSlots(two, one));
      return Promise.resolve(one);
    });
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByText('DSA added: Thursday, 9:00 AM to 10:00 AM.')).toBeTruthy();
    expect(store.restoreSlot).toHaveBeenLastCalledWith('user-1', 'one');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('TT-F-001 a phone goes with the class in the sheet when another device moves it', async () => {
    await open(withSlots(slot('one', 1)));
    expect(shownDay()).toBe('2');
    await user.click(button('DSA 9:00 AM to 10:00 AM'));
    await screen.findByRole('dialog');
    act(() => {
      tell(withSlots(slot('one', 5)));
    });
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(document.activeElement).toBe(button('DSA 9:00 AM to 10:00 AM'));
    });
    expect(shownDay()).toBe('5');
  });

  it('9.12 a sheet whose week is gone closes for good', async () => {
    await open(withSlots(slot('one', 1)));
    await user.click(button('DSA 9:00 AM to 10:00 AM'));
    await screen.findByRole('dialog');
    act(() => {
      fail(new Error('The database is closed'));
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await screen.findByRole('button', { name: 'DSA 9:00 AM to 10:00 AM' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('TT-401 is over once either time is put right', async () => {
    await open(withSlots(slot('one', 1, '09:00', '08:00')));
    await user.click(button('DSA 9:00 AM to 8:00 AM'));
    await screen.findByRole('dialog');
    const form = sheet('Edit class');
    await user.click(form.getByRole('button', { name: 'Save' }));
    expect(form.getByText(/TT-401/u)).toBeTruthy();
    await user.clear(form.getByLabelText('Starts'));
    await user.type(form.getByLabelText('Starts'), '07:00');
    expect(form.queryByText(/TT-401/u)).toBeNull();
    expect(store.editSlot).not.toHaveBeenCalled();
  });

  it('SYS-900 a class that can’t be saved or deleted stays in its sheet, which says so', async () => {
    const row = slot('one', 1);
    await open(withSlots(row));
    store.editSlot.mockRejectedValueOnce(new Error('QuotaExceededError'));
    store.deleteSlot.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await user.click(button('DSA 9:00 AM to 10:00 AM'));
    await screen.findByRole('dialog');
    const form = sheet('Edit class');
    await user.type(form.getByLabelText('Room (optional)'), 'Orion');
    for (const press of ['Save', 'Delete']) {
      await user.click(form.getByRole('button', { name: press }));
      expect((await form.findByRole('alert')).textContent, press).toContain(FAILED);
      await waitFor(() => {
        expect(form.getByRole('button', { name: 'Save' }).getAttribute('aria-busy')).not.toBe(
          'true',
        );
      });
    }
    expect(form.getByLabelText<HTMLInputElement>('Room (optional)').value).toBe('Orion');
    store.editSlot.mockResolvedValue(row);
    await user.click(form.getByRole('button', { name: 'Save' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
    expect(store.editSlot).toHaveBeenLastCalledWith('user-1', 'one', {
      subjectId: 'dsa',
      weekday: 1,
      startsAt: '09:00',
      endsAt: '10:00',
      room: 'Orion',
    });
    const said = screen.getAllByRole('status').map(({ textContent }) => textContent);
    expect(said).toContain('DSA saved: Monday, 9:00 AM to 10:00 AM.');
  });
});
