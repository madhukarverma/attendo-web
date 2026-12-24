// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SyncRows } from '@attendo/sync';
import type { Mark } from '@attendo/core';
import type { MascotProps } from '@attendo/ui/components/mascot';
import type { useStudent } from '../../academics';
import type { MarkRefusal, MarkTarget } from '../mark-store';
import { withMark, type TermMarks } from '../term-marks';

// Spec 8.4, list mode, for today: the header with the day and Phosphate, a card per subject with
// its percent, what it means and its status line, and the marks; every state of 9.12. The device
// is a stand-in with the store's own answers (mark-store.test.ts has the real one).

vi.mock('next-intl/server', () => import('../../../test/intl'));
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  on(TODAY);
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
});

async function open() {
  render(<Classes copy={copy} />);
  await screen.findByRole('heading', { level: 2, name: 'DSA' });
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
    for (const button of screen.getAllByRole<HTMLButtonElement>('button')) {
      expect(button.disabled).toBe(true);
    }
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
    on('2026-09-16');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(screen.getByText(/^Wed, 16 Sep/u)).toBeTruthy();
    expect(card('DSA').queryByRole('alert')).toBeNull();
  });
});
