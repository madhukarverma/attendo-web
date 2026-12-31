// @vitest-environment jsdom
import type { Mark } from '@attendo/core';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  academic,
  classesScreen,
  device,
  DSA,
  givenClasses,
  leaveClasses,
  on,
  openClasses,
  OS,
  pulled,
  student,
  TODAY,
  TODAYS_LINE,
} from '../../../test/classes';
import { later } from '../../../test/later';
import { pagesOnTheirWay } from '../../../test/link';
import { past } from '../../../test/subject-row';
import { handedOver } from '../handed-over';
import { withMark } from '../term-marks';

// Spec 8.4: the header with the day and Phosphate, the strip of days, and in list mode a card per
// subject with its percent, what it means and its status line, the marks and their undo; every
// state of 9.12. The student and the device are stand-ins (test/classes.tsx); the toasts are the
// shell's own. Where the strip stands is in day-strip.test.tsx, and Swipe mode in swipe.test.tsx.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('next/navigation', () => import('../../../test/address'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../calendar', () => import('../../../test/classes'));
vi.mock('../mark-store', () => import('../../../test/classes'));

/** Swipe's chunk, for the one test that opens it. */
const chunk = vi.hoisted(() => ({ asked: 0, arrival: Promise.resolve<unknown>(undefined) }));
vi.mock('./swipe', async (original) => {
  chunk.asked += 1;
  await chunk.arrival;
  return original();
});

// Before the first test, whose 5 seconds this could take on a busy computer.
beforeAll(() => import('./classes'), 30_000);
beforeEach(givenClasses);
afterEach(leaveClasses);

const card = (short: string) => {
  const item = screen.getByRole('heading', { level: 2, name: short }).closest('li');
  if (!item) throw new Error(`No card for ${short}`);
  return within(item);
};
/** Those that show. */
const paragraphs = () => screen.getAllByRole('paragraph').map(({ textContent }) => textContent);
const pressed = (short: string) =>
  card(short)
    .getAllByRole('button', { pressed: true })
    .map((button) => button.textContent);

/** The day after today begins with the page open. */
function tomorrow() {
  on('2026-09-16');
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

describe('8.4 today’s classes', () => {
  it('8.4 a card for each subject, A to Z: its names, percent, meaning and status line', async () => {
    await openClasses();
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

  it('8.4 a subject’s name leads to its page, which knows the way back to the day shown', async () => {
    const name = () => card('DSA').getByRole('link');
    await openClasses();
    expect(name().getAttribute('href')).toBe('/app/classes/dsa');
    // OPS-N-006: only when it is pressed, or every visit would ask for every subject's page.
    expect(name().dataset.prefetch).toBe('false');
    await userEvent.setup().click(screen.getByRole('radio', { name: /^Mon, 14 Sep/u }));
    expect(name().getAttribute('href')).toBe('/app/classes/dsa?date=2026-09-14');
  });

  it('PERF-N-004 a pressed name says that its page is on its way', async () => {
    pagesOnTheirWay();
    await openClasses();
    const name = card('DSA').getByRole('link');
    expect(name.querySelector('.ui-spinner')).not.toBeNull();
    expect(name.querySelector('svg')).toBeNull();
  });

  it('8.4 a subject is added below the cards, to their term', async () => {
    await openClasses();
    const adding = screen.getByTestId('add-subject');
    expect(adding.textContent).toBe('sem-1 1 3 75');
    const last = screen.getByRole('heading', { level: 2, name: 'OS' });
    expect(last.compareDocumentPosition(adding)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('MOT-U-010 the page that a name opens can start from what its card stands on', async () => {
    device.broken = true;
    await openClasses();
    // Handed over once the cards are on the screen.
    await waitFor(() => {
      expect(handedOver('os')).toEqual({ subjects: [OS], marks: past('os', 1, 4) });
    });
    // On its way to the device, it shows already.
    fireEvent.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(handedOver('dsa')).toEqual({
      subjects: [DSA],
      marks: [
        ...past('dsa', 3, 4),
        { subject_id: 'dsa', date: TODAY, status: 'present', sessions: 1 },
      ],
    });
    // Another page doesn't keep it, nor the next student.
    cleanup();
    expect(handedOver('dsa')).toBeNull();
  });

  it('5.1 a percentage just below the target isn’t rounded up to it', async () => {
    device.term = { subjects: [{ ...DSA, target_percent: 67 }], marks: past('dsa', 2, 3) };
    await openClasses();
    expect(card('DSA').getByText('66%')).toBeTruthy();
    expect(card('DSA').getByText('Below 67%')).toBeTruthy();
  });

  it('ATT-F-010 marks a class, changes it and clears it, and the numbers follow', async () => {
    const user = userEvent.setup();
    await openClasses();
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
    await openClasses();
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
    await openClasses();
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

  it('A11Y-N-001 the keyboard goes to the name, ×2, Present, Absent, No class, then the next subject', async () => {
    const user = userEvent.setup();
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'dsa', date: TODAY },
      { status: 'present', sessions: 1 } satisfies Mark,
    );
    await openClasses();
    screen.getByRole('radio', { name: 'List' }).focus();
    const order: string[] = [];
    for (let i = 0; i < 7; i++) {
      await user.tab();
      order.push(document.activeElement?.textContent ?? '');
    }
    expect(order).toEqual([
      'DSAData Structures and Applications',
      '×2',
      'Present',
      'Absent',
      'No class',
      // This one's ×2 can't be pressed yet.
      'OSOperating Systems',
      'Present',
    ]);
    await user.keyboard(' ');
    expect(pressed('OS')).toEqual(['Present']);
  });

  it('9.7 Phosphate’s mood follows the subjects marked today', async () => {
    const user = userEvent.setup();
    await openClasses();
    const mascot = () => screen.getByTestId('mascot').textContent;
    expect(mascot()).toBe('phosphate neutral');
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(mascot()).toBe('phosphate happy');
    await user.click(card('OS').getByRole('button', { name: 'Present' }));
    expect(mascot()).toBe('phosphate sad');
  });
});

describe('5.5 ATT-F-012 the day itself', () => {
  it('5.5 HOME-F-003 has the calendar’s line, and a weekend still takes marks', async () => {
    on('2026-09-19');
    await openClasses();
    expect(paragraphs()).toContain(TODAYS_LINE);
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    expect(pressed('DSA')).toEqual(['Present']);
  });

  it('ATT-F-012 before the term has started nothing can be marked, and it says why', async () => {
    academic.data = student({
      term: { id: 'sem-1', semester: 2, startsOn: '2027-01-04', endsOn: '2027-05-14' },
    });
    await openClasses();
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
    await openClasses();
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
    await openClasses();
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
    await openClasses('?date=2026-09-16');
    expect(screen.getByText('You can mark this day when it comes.')).toBeTruthy();
    expectReadOnly();
  });

  it('5.5 HOME-F-003 the calendar’s line is about today, so another day doesn’t have it', async () => {
    await openClasses('?date=2026-09-12');
    expect(chosen()).toMatch(/^Sat, 12 Sep/u);
    expect(paragraphs()).not.toContain(TODAYS_LINE);
    await userEvent.setup().click(days().getByRole('radio', { name: /15 Sep/u }));
    expect(paragraphs()).toContain(TODAYS_LINE);
  });

  it.each(['2026-08-12', '2026-12-18', '2026-9-14', 'tomorrow', ''])(
    '8.4 an address with "%s", which isn’t one of the days, shows today',
    async (date) => {
      await openClasses(`?date=${date}`);
      expect(pill().getAttribute('datetime')).toBe(TODAY);
    },
  );

  it('A11Y-N-001 the strip is one stop for the Tab key, and the arrow keys move by a day', async () => {
    const user = userEvent.setup();
    await openClasses();
    const stops: (string | null | undefined)[] = [];
    for (let i = 0; i < 4; i++) {
      await user.tab();
      const stop = document.activeElement;
      stops.push(stop?.ariaLabel ?? stop?.closest('button, label')?.textContent);
    }
    expect(stops).toEqual([
      'Choose a date',
      expect.stringMatching(/^Tue, 15 Sept?$/u),
      expect.stringMatching(/^Tue, 15 Sept?, today$/u),
      'List',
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
    await openClasses();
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
    await openClasses();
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
    await openClasses();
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
    await openClasses();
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
    await openClasses('?date=2026-09-14');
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
    await openClasses();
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
    await openClasses();
    await user.click(card('DSA').getByRole('button', { name: 'Present' }));
    await undo();
    act(() => {
      device.tell?.({ subjects: [OS], marks: past('os', 1, 4) });
    });
    device.refusal = 'ATT-302';
    await user.click(await undo());
    await card('DSA').findByRole('alert');
    // Nothing was undone, and the note says so, not the line that tells what a mark did.
    expect(screen.getByRole('status').textContent).toBe('');
    expect(pressed('DSA')).toEqual(['Present']);
    expect(card('DSA').getByText('80%')).toBeTruthy();
  });

  it('ATT-F-030 a press that saved nothing has nothing to undo', async () => {
    device.refusal = 'ATT-301';
    await openClasses();
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    await card('DSA').findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('A11Y-N-001 a screen reader hears what a mark, and its undo, did to the numbers', async () => {
    const user = userEvent.setup();
    await openClasses();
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
    expect(heard()).toBe('');
    device.refusal = null;
    await user.click(await undo());
    // It says that it undid something, since after "No class" no number would change, and the day.
    expect(heard()).toMatch(/^Undone\. DSA: 75%\. Don't miss the next classTue, 15 Sept?$/u);
  });
});

describe('9.12 the other states', () => {
  const busy = () => screen.queryByTestId('classes-skeleton')?.getAttribute('aria-busy');

  it('HOME-U-001 9.12 is busy while the student loads, then until a first pull is over', async () => {
    academic.data = { state: 'loading' };
    device.term = null;
    const { rerender } = render(await classesScreen());
    expect(busy()).toBe('true');
    academic.data = student();
    rerender(await classesScreen());
    // No subject on the device, but there may still be some.
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(busy()).toBe('true');
    expect(screen.queryByText('No subjects yet')).toBeNull();
    // The calendar's line isn't read yet either: it would hold the classes up (PERF-N-005).
    expect(screen.queryByText(TODAYS_LINE)).toBeNull();
  });

  it('ACAD-F-002 a term without subjects is busy until the server was asked again', async () => {
    academic.asking = true;
    device.term = { subjects: [], marks: [] };
    const { rerender } = render(await classesScreen());
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(busy()).toBe('true');
    expect(screen.queryByText('No subjects yet')).toBeNull();
    academic.asking = false;
    rerender(await classesScreen());
    expect(await screen.findByText('No subjects yet')).toBeTruthy();
  });

  it('SYS-900 a device that can’t be read says so, and "Try again" reads it again', async () => {
    await openClasses();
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
    render(await classesScreen());
    const report = screen.getByRole('link', { name: 'Report this problem' });
    expect(report.getAttribute('href')).toBe('/help/errors/SYS-900');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it('PERF-N-007 9.12 Swipe waits for its data and its chunk, and asks for the chunk again', async () => {
    const user = userEvent.setup();
    const skeleton = () => screen.queryByTestId('swipe-skeleton');
    const { term } = device;
    device.term = null;
    window.history.replaceState(null, '', '/app/classes?mode=swipe');
    // None of the tests before this one asked for it.
    expect(chunk.asked).toBe(0);
    let arrival = later();
    chunk.arrival = arrival.promise;
    render(await classesScreen());
    const first = skeleton();
    expect(first?.getAttribute('aria-busy')).toBe('true');
    expect(busy()).toBeUndefined();
    // The data first: the same blocks stay, so nothing flashes.
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    pulled(term ?? { subjects: [], marks: [] });
    expect(screen.getByRole('radiogroup', { name: 'Day' })).toBeTruthy();
    expect(skeleton()).toBe(first);

    arrival.fail(new Error('ChunkLoadError'));
    expect((await screen.findByRole('alert')).textContent).toContain('(SYS-900)');
    expect(skeleton()).toBeNull();
    // Only the stack is missing: the strip and the list are still there to use.
    expect(screen.getByRole('radio', { name: 'List' })).toBeTruthy();
    arrival = later();
    chunk.arrival = arrival.promise;
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
    expect(skeleton()).not.toBeNull();
    arrival.settle(undefined);
    await waitFor(() => {
      expect(document.querySelector('.ui-swipe')).not.toBeNull();
    });
    expect(skeleton()).toBeNull();
    expect(chunk.asked).toBe(2);
  });

  it.each([
    ['no subject this semester', () => (device.term = { subjects: [], marks: [] })],
    ['no semester chosen', () => (academic.data = student({ term: null }))],
  ])('9.12 with %s it offers to add some', async (_case, given) => {
    given();
    pagesOnTheirWay();
    render(await classesScreen());
    expect(await screen.findByRole('heading', { level: 2, name: 'No subjects yet' })).toBeTruthy();
    const add = screen.getByRole('link', { name: 'Add subjects' });
    expect(add.getAttribute('href')).toBe('/app/settings/academics');
    // PERF-N-004.
    expect(add.querySelector('.ui-spinner')).not.toBeNull();
    expect(screen.queryByTestId('add-subject')).toBeNull();
    // One Phosphate, in the empty state itself.
    expect(screen.getByTestId('mascot').textContent).toBe('phosphate neutral');
  });
});

describe('ATT-301 ATT-302 a press that saved nothing', () => {
  it('ATT-302 says why on its own card, which stays though the device has let its subject go', async () => {
    await openClasses();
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
    // Its page asks the device what became of it.
    expect(handedOver('dsa')).toBeNull();
    expect(card('OS').queryByRole('alert')).toBeNull();
    expect(card('OS').getByRole<HTMLButtonElement>('button', { name: 'Present' }).disabled).toBe(
      false,
    );
  });

  it('SYS-900 a device that can’t save says so on each card, until its next press works', async () => {
    const user = userEvent.setup();
    device.broken = true;
    await openClasses();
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
    await openClasses();
    await userEvent.setup().click(card('DSA').getByRole('button', { name: 'Present' }));
    await card('DSA').findByRole('alert');
    tomorrow();
    expect(screen.getByText(/^Wed, 16 Sep/u)).toBeTruthy();
    expect(card('DSA').queryByRole('alert')).toBeNull();
  });
});
