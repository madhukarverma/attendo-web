// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncRows } from '@attendo/sync';
import type { Mark } from '@attendo/core';
import type { MascotProps } from '@attendo/ui/components/mascot';
import type { useStudent } from '../../academics';
import type { MarkRefusal, MarkTarget } from '../mark-store';
import { withMark, type TermMarks } from '../term-marks';

// Spec 8.4, list mode: the header with the day and Phosphate, the strip of days, a card per
// subject with its percent, what it means and its status line, the marks and their undo; every
// state of 9.12. The device is a stand-in with the store's own answers (mark-store.test.ts has the
// real one); the toasts are the shell's own. Where the strip stands is in day-strip.test.tsx.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/navigation', () => import('../../../test/address'));
vi.mock('../../../lib/sync/sync-provider', () => ({
  useDeviceSync: () => ({ userId: 'user-1', generation: 0 }),
}));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
// Its drawing and movement are proved in packages/ui.
vi.mock('@attendo/ui/components/moving-mascot', () => ({
  MovingMascot: ({ kind, mood }: MascotProps) => (
    <i data-testid="mascot">{`${kind} ${String(mood)}`}</i>
  ),
}));
type Academic = ReturnType<typeof useStudent>;
type Ready = Extract<Academic, { state: 'ready' }>;
const academic = vi.hoisted<{ data: Academic }>(() => ({ data: { state: 'loading' } }));
vi.mock('../../academics', () => ({ useStudent: () => academic.data }));

interface Device {
  term: TermMarks | null;
  /** What the store answers instead of saving. */
  refusal: MarkRefusal | null;
  broken: boolean;
  tell: ((term: TermMarks | null) => void) | null;
  fail: ((error: unknown) => void) | null;
}
const device = vi.hoisted<Device>(() => ({
  term: null,
  refusal: null,
  broken: false,
  tell: null,
  fail: null,
}));
vi.mock('../mark-store', () => ({
  watchTermMarks(
    _user: string,
    termId: string,
    listener: (term: TermMarks | null) => void,
    onError: (error: unknown) => void,
  ) {
    if (termId !== 'sem-1') throw new Error(`Another term: ${termId}`);
    device.tell = listener;
    device.fail = onError;
    listener(device.term);
    return () => undefined;
  },
  saveMark(_user: string, target: MarkTarget, mark: Mark | null) {
    if (device.broken) return Promise.reject(new Error('QuotaExceededError'));
    if (device.refusal !== null) return Promise.resolve(device.refusal);
    device.term = withMark(device.term ?? { subjects: [], marks: [] }, target, mark);
    device.tell?.(device.term);
    return Promise.resolve(null);
  },
}));

const { classesCopy } = await import('./copy-server');
const { Classes } = await import('./classes');
const { Toasts } = await import('../../../lib/toasts');
const copy = await classesCopy();

const TODAY = '2026-09-15';

function student(change: Partial<Ready['value']['student']> = {}): Ready {
  return {
    state: 'ready',
    value: {
      student: {
        displayName: 'Asha Rao',
        institutionId: 'nitt',
        programmeId: 'mca',
        term: { id: 'sem-1', startsOn: '2026-08-13', endsOn: '2026-12-17' },
        ...change,
      },
      college: {
        timezone: 'Asia/Kolkata',
        weekendDays: [6, 7],
        minAttendancePercent: 75,
        shortNames: { 'course-dsa': 'DSA', 'course-os': 'OS' },
      },
    },
  };
}

function subject(short: string, name: string, target = 75): SyncRows['subjects'] {
  return {
    id: short.toLowerCase(),
    user_id: 'user-1',
    term_id: 'sem-1',
    course_id: `course-${short.toLowerCase()}`,
    name,
    code: null,
    type: 'theory',
    target_percent: target,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    client_updated_at: '2026-09-15T03:30:00.000Z',
  };
}

const DSA = subject('DSA', 'Data Structures and Applications');
const OS = subject('OS', 'Operating Systems', 80);

/** `present` of `held` classes, one a day, from the 13th of August. */
function past(subjectId: string, present: number, held: number): TermMarks['marks'] {
  return Array.from({ length: held }, (_, day) => ({
    subject_id: subjectId,
    date: `2026-08-${String(13 + day)}`,
    status: day < present ? ('present' as const) : ('absent' as const),
    sessions: 1 as const,
  }));
}

const card = (short: string) => {
  const item = screen.getByRole('heading', { level: 2, name: short }).closest('li');
  if (!item) throw new Error(`No card for ${short}`);
  return within(item);
};
const pressed = (short: string) =>
  card(short)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent);

/** Fixes today, 9:00 in India, and leaves the timers real. */
function on(date: string) {
  vi.setSystemTime(new Date(`${date}T09:00:00+05:30`));
}

/** The day after today begins with the page open. */
function tomorrow() {
  on('2026-09-16');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  on(TODAY);
  window.history.replaceState(null, '', '/app/classes');
  // Not in jsdom, which lays nothing out.
  vi.stubGlobal(
    'ResizeObserver',
    vi.fn(
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    ),
  );
  Element.prototype.scrollTo = vi.fn();
  academic.data = student();
  Object.assign(device, {
    term: { subjects: [OS, DSA], marks: [...past('dsa', 3, 4), ...past('os', 1, 4)] },
    refusal: null,
    broken: false,
    tell: null,
    fail: null,
  } satisfies Device);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function open(query = '') {
  window.history.replaceState(null, '', `/app/classes${query}`);
  const view = render(
    <>
      <Classes copy={copy} />
      <Toasts label="Messages" />
    </>,
  );
  await screen.findByRole('heading', { level: 2, name: 'DSA' });
  return view;
}

describe('8.4 today’s classes', () => {
  it('8.4 a card for each subject, A to Z: its names, percent, meaning and status line', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Classes');
    const day = screen.getByText(/^Tue, 15 Sep/u);
    expect(day.getAttribute('datetime')).toBe(TODAY);
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['DSA', 'OS']);

    const dsa = card('DSA');
    expect(dsa.getByText('Data Structures and Applications')).toBeTruthy();
    expect(dsa.getByText('75%')).toBeTruthy();
    // 9.2: the target in the label is the subject's own.
    expect(dsa.getByText('Close to 75%')).toBeTruthy();
    expect(dsa.getByText("Don't miss the next class")).toBeTruthy();
    const os = card('OS');
    expect(os.getByText('25%')).toBeTruthy();
    expect(os.getByText('Below 80%')).toBeTruthy();
    expect(os.getByText('Attend the next 11')).toBeTruthy();
  });

  it('5.1 a percentage just below the target isn’t rounded up to it', async () => {
    device.term = { subjects: [subject('DSA', DSA.name, 67)], marks: past('dsa', 2, 3) };
    await open();
    expect(card('DSA').getByText('66%')).toBeTruthy();
    expect(card('DSA').getByText('Below 67%')).toBeTruthy();
  });

  it('ATT-F-010 marks a class, changes it and clears it, and the numbers follow', async () => {
    const user = userEvent.setup();
    await open();
    const marks = card('DSA').getByRole('group', { name: /^DSA, Tue, 15 Sep/u });
    const present = within(marks).getByRole('button', { name: 'Present' });
    await user.click(present);
    expect(pressed('DSA')).toEqual(['Present']);
    expect(card('DSA').getByText('80%')).toBeTruthy();
    await user.click(within(marks).getByRole('button', { name: 'Absent' }));
    expect(pressed('DSA')).toEqual(['Absent']);
    expect(card('DSA').getByText('60%')).toBeTruthy();
    expect(card('DSA').getByText('Attend the next 3')).toBeTruthy();
    await user.click(within(marks).getByRole('button', { name: 'No class' }));
    expect(card('DSA').getByText('75%')).toBeTruthy();
    await user.click(within(marks).getByRole('button', { name: 'No class' }));
    expect(card('DSA').queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(card('OS').getByText('25%')).toBeTruthy();
  });

  it('0.4 a press means what the card shows, also when the device knows more by then', async () => {
    await open();
    // Another device's "Present" has just been pulled, and the card doesn't show it yet.
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'dsa', date: TODAY },
      { status: 'present', sessions: 1 },
    );
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    await waitFor(() => {
      expect(card('DSA').getByText('80%')).toBeTruthy();
    });
    expect(pressed('DSA')).toEqual(['Present']);
  });

  it('ATT-F-011 ×2 waits for a present or absent, then counts it twice', async () => {
    const user = userEvent.setup();
    await open();
    const double = card('DSA').getByRole<HTMLButtonElement>('button', {
      name: '×2, a double class: DSA',
    });
    expect(double.disabled).toBe(true);
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(double.disabled).toBe(false);
    await user.click(double);
    expect(pressed('DSA')).toEqual(['×2', 'Present']);
    // 5 of 6.
    expect(card('DSA').getByText('83%')).toBeTruthy();
    await user.click(card('DSA').getByRole('button', { name: 'No class' }));
    expect(double.disabled).toBe(true);
    expect(pressed('DSA')).toEqual(['No class']);
  });

  it('A11Y-N-001 the keyboard goes ×2, Present, Absent, No class, then the next subject', async () => {
    const user = userEvent.setup();
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'dsa', date: TODAY },
      { status: 'present', sessions: 1 } satisfies Mark,
    );
    await open();
    within(screen.getByRole('radiogroup')).getByRole('radio', { checked: true }).focus();
    const order: string[] = [];
    for (let i = 0; i < 5; i++) {
      await user.tab();
      order.push(document.activeElement?.textContent ?? '');
    }
    expect(order).toEqual(['×2', 'Present', 'Absent', 'No class', 'Present']);
    await user.keyboard(' ');
    expect(pressed('OS')).toEqual(['Present']);
  });

  it('9.7 Phosphate’s mood follows the subjects marked today', async () => {
    const user = userEvent.setup();
    await open();
    const mascot = () => screen.getByTestId('mascot').textContent;
    expect(mascot()).toBe('phosphate neutral');
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(mascot()).toBe('phosphate happy');
    await user.click(card('OS').getByRole('button', { name: 'Present' }));
    expect(mascot()).toBe('phosphate sad');
  });
});

describe('5.5 ATT-F-012 the day itself', () => {
  it('5.5 on a weekend says there are no classes, and still takes marks', async () => {
    on('2026-09-19');
    await open();
    expect(screen.getByText("It's the weekend. No classes today.")).toBeTruthy();
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(pressed('DSA')).toEqual(['Present']);
  });

  it('5.5 on a weekday it doesn’t', async () => {
    await open();
    expect(screen.queryByText(/weekend/u)).toBeNull();
  });

  it('ATT-F-012 before the term has started nothing can be marked, and it says why', async () => {
    academic.data = student({
      term: { id: 'sem-1', startsOn: '2027-01-04', endsOn: '2027-05-14' },
    });
    await open();
    expect(screen.getByText('This day is before the term started.')).toBeTruthy();
    expectReadOnly();
  });
});

const days = () => within(screen.getByRole('radiogroup', { name: 'Day' }));
const chosen = () => days().getByRole<HTMLInputElement>('radio', { checked: true }).ariaLabel;
/** The shown day's pill. */
const pill = () => screen.getByText(/^\w{3}, \d/u, { selector: 'time' });

/** What the address keeps, which it has once the student has stopped choosing. */
async function expectQuery(query: string) {
  await waitFor(() => {
    expect(window.location.search).toBe(query);
  });
}

function expectReadOnly() {
  const buttons = screen
    .getAllByRole('listitem')
    .flatMap((item) => within(item).getAllByRole<HTMLButtonElement>('button'));
  expect(buttons).toHaveLength(8);
  expect(buttons.every((button) => button.disabled)).toBe(true);
}

describe('8.4 the other days', () => {
  it('8.4 5.5 the strip has every day of the term, today chosen, and a dot on marked ones', async () => {
    await open();
    const all = days().getAllByRole<HTMLInputElement>('radio');
    expect(all).toHaveLength(127);
    expect(all.at(0)?.ariaLabel).toMatch(/^Thu, 13 Aug, marked$/u);
    expect(all.at(-1)?.ariaLabel).toMatch(/^Thu, 17 Dec$/u);
    expect(chosen()).toMatch(/^Tue, 15 Sept?, today$/u);
    // Two subjects were marked on each of 4 days.
    expect(days().getAllByRole('radio', { name: /, marked$/u })).toHaveLength(4);
  });

  it('ATT-F-012 a day that is over can be marked, and the date goes back to today', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(days().getByRole('radio', { name: /^Mon, 14 Sep/u }));
    expect(pill().getAttribute('datetime')).toBe('2026-09-14');
    await expectQuery('?date=2026-09-14');
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(pressed('DSA')).toEqual(['Present']);
    expect(card('DSA').getByText('80%')).toBeTruthy();
    expect(chosen()).toMatch(/^Mon, 14 Sept?, marked$/u);
    expect(device.term?.marks.at(-1)?.date).toBe('2026-09-14');

    const back = screen.getByRole('button', { name: /^Mon, 14 Sept?, back to today$/u });
    expect(back.ariaPressed).toBe('false');
    await user.click(back);
    expect(chosen()).toMatch(/^Tue, 15 Sept?, today$/u);
    await expectQuery('');
    expect(card('DSA').queryAllByRole('button', { pressed: true })).toEqual([]);
    // Highlighted, and with nothing more to do.
    expect(screen.getByRole('button', { name: /^Tue, 15 Sept?$/u }).ariaPressed).toBe('true');
  });

  it('ATT-F-012 a day to come is read-only, and says when it can be marked', async () => {
    await open('?date=2026-09-16');
    expect(screen.getByText('You can mark this day when it comes.')).toBeTruthy();
    expectReadOnly();
  });

  it('5.5 the weekend line is about today, not another weekend', async () => {
    await open('?date=2026-09-12');
    expect(chosen()).toMatch(/^Sat, 12 Sep/u);
    expect(screen.queryByText(/weekend/u)).toBeNull();
  });

  it.each(['2026-08-12', '2026-12-18', '2026-9-14', 'tomorrow', ''])(
    '8.4 an address with "%s", which isn’t one of the days, shows today',
    async (date) => {
      await open(`?date=${date}`);
      expect(pill().getAttribute('datetime')).toBe(TODAY);
    },
  );

  it('A11Y-N-001 the strip is one stop for the Tab key, and the arrow keys move by a day', async () => {
    const user = userEvent.setup();
    await open();
    const stops: (string | null)[] = [];
    for (let i = 0; i < 4; i++) {
      await user.tab();
      stops.push(document.activeElement?.ariaLabel ?? document.activeElement?.textContent ?? null);
    }
    expect(stops).toEqual([
      'Choose a date',
      expect.stringMatching(/^Tue, 15 Sept?$/u),
      expect.stringMatching(/^Tue, 15 Sept?, today$/u),
      'Present',
    ]);
    await user.tab({ shift: true });
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(chosen()).toMatch(/^Sun, 13 Sept?$/u);
    expect(document.activeElement?.ariaLabel).toBe(chosen());
    await user.keyboard('{ArrowRight}');
    expect(pill().getAttribute('datetime')).toBe('2026-09-14');
    await expectQuery('?date=2026-09-14');
    // Today has no date in the address, so tomorrow it opens on tomorrow.
    await user.keyboard('{ArrowRight}');
    expect(chosen()).toMatch(/, today$/u);
    await expectQuery('');
  });

  it('8.4 the date field goes to any day of the strip, and to today when it is cleared', async () => {
    await open();
    const field = screen.getByLabelText<HTMLInputElement>('Choose a date', { selector: 'input' });
    const type = (value: string) => {
      fireEvent.change(field, { target: { value } });
    };
    expect([field.type, field.min, field.max]).toEqual(['date', '2026-08-13', '2026-12-17']);
    expect(field.value).toBe(TODAY);
    type('2026-08-20');
    expect(chosen()).toMatch(/^Thu, 20 Aug$/u);
    await expectQuery('?date=2026-08-20');
    // A picker that lets such a day be chosen all the same.
    type('2026-08-12');
    expect(field.value).toBe('2026-08-20');
    type('');
    expect(chosen()).toMatch(/, today$/u);
    await expectQuery('');
  });

  it('8.4 its button opens the browser’s picker, or else the field', async () => {
    const user = userEvent.setup();
    await open();
    const field = screen.getByLabelText<HTMLInputElement>('Choose a date', { selector: 'input' });
    const button = screen.getByRole('button', { name: 'Choose a date' });
    button.focus();
    // jsdom's field has no picker to show, like an older browser's.
    await user.keyboard('{Enter}');
    expect(document.activeElement).toBe(field);
    const showPicker = vi.fn();
    field.showPicker = showPicker;
    button.focus();
    await user.keyboard('{Enter}');
    expect(showPicker).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button);
    // A tap lands on the field, which lies over the button.
    await user.click(field);
    expect(showPicker).toHaveBeenCalledTimes(2);
  });
});

describe('ATT-F-030 undo', () => {
  const undo = () => screen.findByRole('button', { name: 'Undo' });
  const DOUBLE = '×2, a double class: DSA';

  it('ATT-F-030 a toast names each mark, one at a time', async () => {
    const user = userEvent.setup();
    await open();
    const press = async (name: string) => user.click(card('DSA').getByRole('button', { name }));
    await press('Present');
    expect(await screen.findByText('Marked DSA present')).toBeTruthy();
    await press(DOUBLE);
    expect(await screen.findByText('Marked DSA present ×2')).toBeTruthy();
    await press('Absent');
    expect(await screen.findByText('Marked DSA absent ×2')).toBeTruthy();
    await press(DOUBLE);
    expect(await screen.findByText('Marked DSA absent')).toBeTruthy();
    await press('No class');
    expect(await screen.findByText('Marked no class for DSA')).toBeTruthy();
    await press('No class');
    expect(await screen.findByText('Cleared DSA')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1);
  });

  it('ATT-F-030 gives back what the day held before, ×2 included', async () => {
    const user = userEvent.setup();
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'dsa', date: TODAY },
      { status: 'absent', sessions: 2 },
    );
    await open();
    await user.click(card('DSA').getByRole('button', { name: 'No class' }));
    expect(card('DSA').getByText('75%')).toBeTruthy();
    await user.click(await undo());
    expect(pressed('DSA')).toEqual(['×2', 'Absent']);
    expect(card('DSA').getByText('50%')).toBeTruthy();
    // An undo offers no undo of its own.
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    });
  });

  it('ATT-F-030 changes the day that was marked, and shows it', async () => {
    const user = userEvent.setup();
    await open('?date=2026-09-14');
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    await undo();
    await user.click(days().getByRole('radio', { name: /, today$/u }));
    expect(pill().getAttribute('datetime')).toBe(TODAY);
    await user.click(await undo());
    expect(pill().getAttribute('datetime')).toBe('2026-09-14');
    expect(card('DSA').queryAllByRole('button', { pressed: true })).toEqual([]);
    expect(device.term?.marks.some((mark) => mark.date >= '2026-09-14')).toBe(false);
  });

  it('ATT-F-030 goes back to the day that was marked also when it was today, before midnight', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    await undo();
    tomorrow();
    expect(pill().getAttribute('datetime')).toBe('2026-09-16');
    await user.click(await undo());
    expect(pill().getAttribute('datetime')).toBe(TODAY);
    expect(card('DSA').queryAllByRole('button', { pressed: true })).toEqual([]);
  });

  it('ATT-302 one that finds its subject archived says so on the card as it was marked', async () => {
    const user = userEvent.setup();
    await open();
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    await undo();
    act(() => {
      device.tell?.({ subjects: [OS], marks: past('os', 1, 4) });
    });
    device.refusal = 'ATT-302';
    await user.click(await undo());
    await card('DSA').findByRole('alert');
    // Nothing was undone.
    expect(pressed('DSA')).toEqual(['Present']);
    expect(card('DSA').getByText('80%')).toBeTruthy();
  });

  it('ATT-F-030 a press that saved nothing has nothing to undo', async () => {
    device.refusal = 'ATT-301';
    await open();
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    await card('DSA').findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('A11Y-N-001 a screen reader hears what a mark, and its undo, did to the numbers', async () => {
    const user = userEvent.setup();
    await open();
    const heard = () => screen.getByRole('status').textContent;
    expect(heard()).toBe('');
    await user.click(card('OS').getByRole('button', { name: 'Present' }));
    expect(heard()).toBe('OS: 40%. Attend the next 10');
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(heard()).toBe("DSA: 80%. Don't miss the next class");
    await screen.findByText('Marked DSA present');
    // One that saves nothing leaves the toast, and its undo, as they are.
    device.refusal = 'ATT-301';
    await user.click(card('OS').getByRole('button', { name: 'Absent' }));
    await card('OS').findByRole('alert');
    expect(heard()).toBe('OS: 40%. Attend the next 10');
    device.refusal = null;
    await user.click(await undo());
    // It says that it undid something: after "No class" no number would change.
    expect(heard()).toBe("Undone. DSA: 75%. Don't miss the next class");
  });
});

describe('9.12 the other states', () => {
  const busy = () => screen.queryByTestId('classes-skeleton')?.getAttribute('aria-busy');

  it('HOME-U-001 9.12 is busy while the student loads, then until a first pull is over', async () => {
    academic.data = { state: 'loading' };
    device.term = null;
    const { rerender } = render(<Classes copy={copy} />);
    expect(busy()).toBe('true');
    academic.data = student();
    rerender(<Classes copy={copy} />);
    // No subject on the device, but there may still be some.
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(busy()).toBe('true');
    expect(screen.queryByText('No subjects yet')).toBeNull();
  });

  it('SYS-900 a device that can’t be read says so, and "Try again" reads it again', async () => {
    await open();
    await waitFor(() => {
      expect(device.fail).not.toBeNull();
    });
    device.fail?.(new Error('read failed'));
    expect(await screen.findByText(/Something unexpected happened/u)).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    // The button went with its note: the focus is at the top of the screen, not lost.
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(await screen.findByRole('heading', { level: 2, name: 'DSA' })).toBeTruthy();
  });

  it('9.12 a student that can’t be loaded says so with its own retry', async () => {
    const retry = vi.fn();
    academic.data = { state: 'failed', retry };
    render(<Classes copy={copy} />);
    const report = screen.getByRole('link', { name: 'Report this problem' });
    expect(report.getAttribute('href')).toBe('/help/errors/SYS-900');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no subject this semester', () => (device.term = { subjects: [], marks: [] })],
    ['no semester chosen', () => (academic.data = student({ term: null }))],
  ])('9.12 with %s it offers to add some', async (_case, given) => {
    given();
    render(<Classes copy={copy} />);
    expect(await screen.findByRole('heading', { level: 2, name: 'No subjects yet' })).toBeTruthy();
    const add = screen.getByRole('link', { name: 'Add subjects' });
    expect(add.getAttribute('href')).toBe('/app/settings/academics');
    // One Phosphate, in the empty state itself.
    expect(screen.getByTestId('mascot').textContent).toBe('phosphate neutral');
  });
});

describe('ATT-301 ATT-302 a press that saved nothing', () => {
  it('ATT-302 says why on its own card, which stays though the device has let its subject go', async () => {
    await open();
    device.refusal = 'ATT-302';
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    const note = await card('DSA').findByRole('alert');
    act(() => {
      device.tell?.({ subjects: [OS], marks: past('os', 1, 4) });
    });
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['DSA', 'OS']);
    expect(note.isConnected).toBe(true);
    expect(note.textContent).toContain(
      'That subject was archived. Restore it to mark attendance. (ATT-302)',
    );
    expect(within(note).getByRole('link').getAttribute('href')).toBe('/help/errors/ATT-302');
    // The press was taken back, and an archived subject takes no other.
    const buttons = card('DSA').getAllByRole<HTMLButtonElement>('button');
    expect(buttons.map((button) => [button.disabled, button.ariaPressed])).toEqual(
      Array(4).fill([true, 'false']),
    );
    expect(card('DSA').getByText('75%')).toBeTruthy();
    expect(card('OS').queryByRole('alert')).toBeNull();
    expect(card('OS').getByRole<HTMLButtonElement>('button', { name: 'Present' }).disabled).toBe(
      false,
    );
  });

  it('SYS-900 a device that can’t save says so on each card, until its next press works', async () => {
    const user = userEvent.setup();
    device.broken = true;
    await open();
    for (const short of ['DSA', 'OS']) {
      await user.click(card(short).getByRole('button', { name: 'Present' }));
      expect((await card(short).findByRole('alert')).textContent).toContain('(SYS-900)');
    }
    device.broken = false;
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    await waitFor(() => {
      expect(card('DSA').queryByRole('alert')).toBeNull();
    });
    expect(pressed('DSA')).toEqual(['Present']);
    expect(card('OS').getByRole('alert')).toBeTruthy();
    // Only the note on an archived subject keeps its card.
    act(() => {
      device.tell?.({ subjects: [DSA], marks: [] });
    });
    expect(screen.queryByRole('heading', { level: 2, name: 'OS' })).toBeNull();
  });

  it('SYS-900 the note is about its own day, so it goes when the next one begins', async () => {
    device.broken = true;
    await open();
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    await card('DSA').findByRole('alert');
    tomorrow();
    expect(screen.getByText(/^Wed, 16 Sep/u)).toBeTruthy();
    expect(card('DSA').queryByRole('alert')).toBeNull();
  });
});
