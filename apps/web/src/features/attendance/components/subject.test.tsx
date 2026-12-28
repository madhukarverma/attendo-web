// @vitest-environment jsdom
import { MotionRoot } from '@attendo/ui/components/motion-root';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import {
  academic,
  broughtIntoView,
  device,
  DSA,
  givenClasses,
  leaveClasses,
  MATHS,
  OS,
  pulled,
  student,
  subjectPage,
} from '../../../test/classes';
import { pagesOnTheirWay } from '../../../test/link';
import { past } from '../../../test/subject-row';
import { handOver } from '../handed-over';
import type { DayMark } from '../term-marks';

// Spec 8.4, a subject's page: how it stands, and its history with every day editable; every state
// of 9.12. The student and the device are stand-ins (test/classes.tsx).

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/link', () => import('../../../test/link'));
vi.mock('next/navigation', () => import('../../../test/address'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../mark-store', () => import('../../../test/classes'));

beforeAll(() => import('./subject'), 30_000);
beforeEach(givenClasses);
afterEach(leaveClasses);

const ARCHIVED = '2026-09-15T03:30:00.000Z';

/** Opens the page, with its data there. */
async function openSubject(id = 'dsa', query = '') {
  render(await subjectPage(id, query));
  await screen.findByRole('heading', { name: 'History' });
}

const title = () => screen.getByRole('heading', { level: 1 });
const history = () => within(screen.getByRole('region', { name: 'History' }));
/** The days of the history, as a student reads them. */
const listed = () =>
  history()
    .getAllByRole('listitem')
    .map((day) => day.textContent);
/** Only their dates. */
const days = () => listed().map((text) => /^\w{3}, \d+ \w{3}/u.exec(text)?.[0]);
const day = (date: string) => history().getByRole('button', { name: new RegExp(`, ${date}`, 'u') });
const marks = () => within(history().getByRole('group'));

/** What the page says of the numbers: Present, Absent, Held and Target. */
function counts() {
  return Object.fromEntries(
    screen.getAllByRole('term').map((term) => [term.textContent, term.nextSibling?.textContent]),
  );
}

describe('8.4 a subject’s page', () => {
  it('5.1 9.2 says how it stands: the percent with a decimal, its meaning, the line and the numbers', async () => {
    device.term = {
      subjects: [{ ...DSA, color_index: 3 }, OS],
      marks: [...past('dsa', 5, 6), ...past('os', 1, 4)],
    };
    await openSubject();
    expect(title().textContent).toBe('DSA');
    expect(screen.getByText('Data Structures and Applications')).toBeTruthy();
    expect(screen.getByText('83.3%')).toBeTruthy();
    expect(screen.getByText('On track')).toBeTruthy();
    expect(screen.getByText("Don't miss the next class")).toBeTruthy();
    expect(counts()).toEqual({ Present: '5', Absent: '1', Held: '6', Target: '75%' });
    // Behind the words the bar, in the subject's colour, never fuller than its percent.
    const bar = document.querySelector<HTMLElement>('.ui-bar');
    expect(bar?.style.getPropertyValue('--ui-bar-share')).toBe('0.833');
    expect(bar?.style.getPropertyValue('--ui-bar-color')).toBe('var(--subject-3)');
    expect(bar?.querySelector<HTMLElement>('.ui-bar__target')?.style.left).toBe('75%');
    // 9.7
    expect(screen.getByTestId('mascot').textContent).toBe('phosphate happy');
    // Without lecture hours there is no outlook.
    expect(screen.queryByText(/lecture/u)).toBeNull();
  });

  it('5.1 with lecture hours it says how many of those left can be missed', async () => {
    device.term = { subjects: [{ ...DSA, lecture_hours: 40 }], marks: past('dsa', 15, 18) };
    await openSubject();
    expect(screen.getByText('You can miss 7 of the 22 lectures left.')).toBeTruthy();
  });

  it('9.7 Phosphate is neutral before the first mark, and sad below the target', async () => {
    device.term = { subjects: [DSA, OS], marks: past('os', 1, 4) };
    await openSubject();
    expect(screen.getByTestId('mascot').textContent).toBe('phosphate neutral');
    expect(screen.getByText('0.0%')).toBeTruthy();
    expect(history().getByText('No classes marked yet.')).toBeTruthy();
    leaveClasses();
    givenClasses();
    await openSubject('os');
    expect(screen.getByTestId('mascot').textContent).toBe('phosphate sad');
    expect(screen.getByText('Below 80%')).toBeTruthy();
  });

  it('MOT-U-010 opens complete with what Classes shows of it, then as the device has it', async () => {
    onTestFinished(
      handOver({ subjects: [OS, DSA], marks: [...past('os', 3, 4), ...past('dsa', 1, 4)] }),
    );
    render(await subjectPage('dsa'));
    expect(title().textContent).toBe('DSA');
    expect(screen.getByText('25.0%')).toBeTruthy();
    expect(await screen.findByText('75.0%')).toBeTruthy();
  });

  it('8.4 what changes the subject gets it as it is, and the college’s minimum', async () => {
    await openSubject('os');
    expect(screen.getByTestId('actions').textContent).toBe('os active 75');
    pulled({ subjects: [{ ...OS, archived_at: ARCHIVED }], marks: [] });
    expect(screen.getByTestId('actions').textContent).toBe('os archived 75');
  });

  it('8.4 leads back to Classes, and to the day that it showed', async () => {
    await openSubject('dsa', '?date=2026-09-14');
    const back = screen.getByRole('link', { name: 'Classes' });
    expect(back.getAttribute('href')).toBe('/app/classes?date=2026-09-14');
  });
});

describe('8.4 its history', () => {
  it('8.4 lists every marked day, newest first, by month, with its mark', async () => {
    const mark = (date: string, status: DayMark['status'], sessions: 1 | 2): DayMark => ({
      subject_id: 'dsa',
      date,
      status,
      sessions,
    });
    device.term = {
      subjects: [DSA, MATHS],
      marks: [
        mark('2026-08-31', 'absent', 1),
        mark('2026-09-14', 'present', 2),
        mark('2026-09-01', 'cancelled', 1),
        mark('2026-08-13', 'present', 1),
        ...past('maths', 1, 1),
      ],
    };
    await openSubject();
    expect(listed().map((text) => text.replace('Sept', 'Sep'))).toEqual([
      'Mon, 14 SepPresent ×2',
      'Tue, 1 SepNo class',
      'Mon, 31 AugAbsent',
      'Thu, 13 AugPresent',
    ]);
    const months = history().getAllByRole('heading', { level: 3 });
    expect(months.map((month) => month.textContent)).toEqual(['September 2026', 'August 2026']);
  });

  it('8.4 ATT-F-010 ATT-F-011 a day opens in its place, one at a time, and the numbers follow what is made of it', async () => {
    const user = userEvent.setup();
    await openSubject();
    expect(screen.getByText('75.0%')).toBeTruthy();
    const sixteenth = day('16 Aug');
    expect(sixteenth.getAttribute('aria-expanded')).toBe('false');
    await user.click(sixteenth);
    expect(sixteenth.getAttribute('aria-expanded')).toBe('true');
    // Its buttons may open below the screen.
    expect(broughtIntoView.mock.contexts).toEqual([sixteenth.closest('li')]);
    expect(broughtIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'instant' });
    expect(marks().getByRole('button', { pressed: true }).textContent).toBe('Absent');

    await user.click(marks().getByRole('button', { name: 'Present' }));
    expect(screen.getByText('100.0%')).toBeTruthy();
    expect(counts()).toMatchObject({ Present: '4', Absent: '0' });
    expect(screen.getByRole('status').textContent).toBe('DSA: 100.0%. Can miss 1');
    await user.click(history().getByRole('button', { name: '×2, a double class: DSA' }));
    expect(counts()).toMatchObject({ Present: '5', Held: '5' });

    await user.click(day('13 Aug'));
    expect(sixteenth.getAttribute('aria-expanded')).toBe('false');
    expect(sixteenth.textContent).toBe('Sun, 16 AugPresent ×2');
    expect(history().getAllByRole('group')).toHaveLength(1);
    await user.click(day('13 Aug'));
    expect(history().queryByRole('group')).toBeNull();
  });

  it('ATT-F-030 the toast undoes the change, also once its day is closed', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('16 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    expect(await screen.findByText('Marked DSA present')).toBeTruthy();
    await user.click(day('16 Aug'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(screen.getByText('75.0%')).toBeTruthy();
    });
    expect(day('16 Aug').textContent).toBe('Sun, 16 AugAbsent');
    expect(screen.getByRole('status').textContent).toBe(
      "Undone. DSA: 75.0%. Don't miss the next class",
    );
  });

  it('8.4 a cleared day stays while it is open, so it can be marked again; then the focus goes on', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('15 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    expect(counts()).toMatchObject({ Held: '3' });
    expect(days()).toEqual(['Sun, 16 Aug', 'Sat, 15 Aug', 'Fri, 14 Aug', 'Thu, 13 Aug']);
    await user.click(marks().getByRole('button', { name: 'Absent' }));
    expect(counts()).toMatchObject({ Held: '4', Absent: '2' });
    await user.click(marks().getByRole('button', { name: 'Absent' }));

    await user.click(day('15 Aug'));
    expect(days()).toEqual(['Sun, 16 Aug', 'Fri, 14 Aug', 'Thu, 13 Aug']);
    expect(document.activeElement?.textContent).toBe('History');
  });

  it('9.8 in Apple mode an opened day comes into sight smoothly', async () => {
    render(<MotionRoot mode="apple">{await subjectPage('dsa')}</MotionRoot>);
    await screen.findByRole('heading', { name: 'History' });
    await userEvent.setup().click(day('16 Aug'));
    expect(broughtIntoView).toHaveBeenCalledWith({ block: 'nearest', behavior: 'smooth' });
  });

  /** DSA present every day, this many from the 13th of August. */
  const everyDay = (count: number) =>
    Array.from({ length: count }, (_, index): DayMark => {
      const date = new Date(Date.UTC(2026, 7, 13 + index)).toISOString().slice(0, 10);
      return { subject_id: 'dsa', date, status: 'present', sessions: 1 };
    });

  it('PERF-N-009 shows 50 days, and 50 more when asked, going on at the first of them', async () => {
    device.term = { subjects: [DSA], marks: everyDay(120) };
    const user = userEvent.setup();
    await openSubject();
    expect(listed()).toHaveLength(50);
    const more = history().getByRole('button', { name: 'Show more' });
    const last = listed().at(-1);
    await user.click(more);
    expect(listed()).toHaveLength(100);
    expect(listed()[49]).toBe(last);
    expect(document.activeElement).toBe(history().getAllByRole('listitem')[50]);
    await user.click(more);
    expect(listed()).toHaveLength(120);
    expect(document.activeElement).toBe(history().getAllByRole('listitem')[100]);
    expect(history().queryByRole('button', { name: 'Show more' })).toBeNull();
  });

  it('PERF-N-009 the last of the 50 stays while it is open, when another device marks a newer day', async () => {
    const marked = everyDay(60);
    device.term = { subjects: [DSA], marks: marked.slice(0, -1) };
    await openSubject();
    // The 59th day from the 13th of August is the newest; the 10th is the last of the 50.
    const user = userEvent.setup();
    await user.click(day('22 Aug'));
    pulled({ subjects: [DSA], marks: marked });
    expect(listed()).toHaveLength(51);
    expect(days().at(-1)).toBe('Sat, 22 Aug');
    expect(marks().getByRole('button', { pressed: true }).textContent).toBe('Present');
    // And once it is closed.
    await user.click(day('22 Aug'));
    expect(document.activeElement).toBe(day('22 Aug'));
  });
});

describe('9.12 what the page says when a mark can’t be saved', () => {
  it('SYS-900 each day says so for itself, until it is saved, and the numbers are said again then', async () => {
    device.broken = true;
    const user = userEvent.setup();
    await openSubject();
    for (const date of ['16 Aug', '15 Aug']) {
      await user.click(day(date));
      await user.click(marks().getByRole('button', { name: 'No class' }));
    }
    const notes = () =>
      history()
        .queryAllByRole('alert')
        .map((note) => /\d+ Aug/u.exec(note.closest('li')?.textContent ?? '')?.[0]);
    await waitFor(() => {
      expect(notes()).toEqual(['16 Aug', '15 Aug']);
    });
    device.broken = false;
    await user.click(marks().getByRole('button', { name: 'No class' }));
    expect(notes()).toEqual(['16 Aug']);
    expect(screen.getByRole('status').textContent).toBe('DSA: 66.6%. Attend the next 1');
  });

  it('SYS-900 takes the mark back, and says so at its day', async () => {
    device.broken = true;
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('16 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    const note = await history().findByRole('alert');
    expect(note.textContent).toContain('(SYS-900)');
    expect(note.closest('li')?.textContent).toContain('16 Aug');
    expect(screen.getByText('75.0%')).toBeTruthy();
    expect(screen.queryByText(/^Marked/u)).toBeNull();
    expect(screen.getByRole('status').textContent).toBe('');
    device.broken = false;
    await user.click(marks().getByRole('button', { name: 'Present' }));
    expect(history().queryByRole('alert')).toBeNull();
  });

  it('SYS-900 an undo that fails says so at its day, which had left the list', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('15 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    await user.click(day('15 Aug'));
    expect(listed()).toHaveLength(3);
    device.broken = true;
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    const note = await history().findByRole('alert');
    expect(note.closest('li')?.textContent).toContain('Sat, 15 AugNot marked');
  });

  it('ATT-302 an archived subject keeps its numbers and its history, read-only', async () => {
    device.term = { subjects: [{ ...DSA, archived_at: ARCHIVED }], marks: past('dsa', 3, 4) };
    await openSubject();
    expect(screen.getByText('75.0%')).toBeTruthy();
    expect(
      screen.getByText("This subject is archived, so its marks can't be changed."),
    ).toBeTruthy();
    expect(listed()).toHaveLength(4);
    expect(history().queryAllByRole('button')).toEqual([]);
  });

  it('ATT-302 says so at the day, when another device archived it as the student pressed', async () => {
    device.refusal = 'ATT-302';
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('16 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    pulled({ subjects: [{ ...DSA, archived_at: ARCHIVED }], marks: past('dsa', 3, 4) });
    const note = await history().findByRole('alert');
    expect(note.textContent).toContain('Restore it to mark attendance. (ATT-302)');
    expect(history().queryByRole('group')).toBeNull();
    // The button it was pressed with has gone.
    expect(document.activeElement).toBe(note.closest('li'));
    // Restored, it can be marked again, and the note is over.
    pulled({ subjects: [DSA], marks: past('dsa', 3, 4) });
    expect(history().queryByRole('alert')).toBeNull();
    expect(marks().getByRole('button', { pressed: true }).textContent).toBe('Absent');
  });
});

describe('ATT-302 an archive from another device, while a day is open', () => {
  const archive = () => {
    const term = device.term ?? { subjects: [], marks: [] };
    pulled({ ...term, subjects: [{ ...DSA, archived_at: ARCHIVED }] });
  };

  it('ATT-302 the focus goes to the list when the open day has no mark, and so leaves it', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('15 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    archive();
    expect(days()).toEqual(['Sun, 16 Aug', 'Fri, 14 Aug', 'Thu, 13 Aug']);
    expect(document.activeElement?.textContent).toBe('History');
  });

  it('ATT-302 the focus stays at a closed day, whose button goes too', async () => {
    await openSubject();
    act(() => {
      day('14 Aug').focus();
    });
    archive();
    expect(document.activeElement?.textContent).toBe('Fri, 14 AugPresent');
  });

  it('ATT-302 the focus stays where it is when it was elsewhere', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('15 Aug'));
    const back = screen.getByRole('link', { name: 'Classes' });
    act(() => {
      back.focus();
    });
    archive();
    expect(document.activeElement).toBe(back);
  });

  it('ATT-302 nothing takes the focus when nothing had it, as after a tap in Safari', async () => {
    await openSubject();
    fireEvent.click(day('15 Aug'));
    archive();
    expect(document.activeElement).toBe(document.body);
  });

  it('ATT-302 "Undo" saves nothing then, and says so at its day', async () => {
    const user = userEvent.setup();
    await openSubject();
    await user.click(day('16 Aug'));
    await user.click(marks().getByRole('button', { name: 'Present' }));
    archive();
    device.refusal = 'ATT-302';
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    const note = await history().findByRole('alert');
    expect(note.closest('li')?.textContent).toContain('Sun, 16 AugPresent');
    expect(screen.getByText('100.0%')).toBeTruthy();
  });
});

describe('9.12 before there is a subject to show', () => {
  it('9.12 a link that names none of the student’s subjects says so, with a way back', async () => {
    pagesOnTheirWay();
    render(await subjectPage('nothing'));
    expect(await screen.findByRole('heading', { name: 'No such subject' })).toBeTruthy();
    expect(title().textContent).toBe('Subject');
    const back = screen.getByRole('link', { name: 'See your classes' });
    expect(back.getAttribute('href')).toBe('/app/classes');
    // PERF-N-004.
    expect(back.querySelector('.ui-spinner')).not.toBeNull();
  });

  it('HOME-U-001 waits while the subject may still come', async () => {
    device.term = null;
    render(await subjectPage('dsa'));
    expect(screen.getByTestId('subject-skeleton')).toBeTruthy();
    expect(title().className).toContain('sr-only');
    await waitFor(() => {
      expect(device.tell).not.toBeNull();
    });
    expect(screen.queryByRole('heading', { name: 'No such subject' })).toBeNull();
    pulled({ subjects: [DSA], marks: [] });
    expect(title().textContent).toBe('DSA');
    expect(screen.queryByTestId('subject-skeleton')).toBeNull();
  });

  it('SYS-900 says when the device can’t be read, and tries again', async () => {
    const user = userEvent.setup();
    await openSubject();
    act(() => {
      device.fail?.(new Error('UnknownError'));
    });
    expect(screen.getByRole('alert').textContent).toContain('(SYS-900)');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(document.activeElement).toBe(title());
    expect(await screen.findByText('75.0%')).toBeTruthy();
  });

  it('SYS-900 says when the college’s rules can’t be read', async () => {
    const retry = vi.fn();
    academic.data = { state: 'failed', retry };
    render(await subjectPage('dsa'));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('9.12 leads to Classes, which says how to go on, while Settings has let go of the college', async () => {
    const { value } = student();
    academic.data = { state: 'ready', value: { ...value, college: null } };
    render(await subjectPage('dsa'));
    expect(await screen.findByRole('link', { name: 'See your classes' })).toBeTruthy();
  });
});
