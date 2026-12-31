// @vitest-environment jsdom
import type { Mark } from '@attendo/core';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLayoutEffect } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  device,
  DSA,
  givenClasses,
  leaveClasses,
  MATHS,
  openClasses,
  OS,
  pulled,
  TODAY,
} from '../../../test/classes';
import { past } from '../../../test/subject-row';
import { useSwipeKeys } from '../hooks/use-swipe-keys';
import { withMark } from '../term-marks';

// Swipe mode (ATT-F-020) on the Classes screen: the stack of the day's unmarked subjects, its five
// buttons and its keys, "Undo" across both modes (ATT-F-030), and what it says when all is marked
// or something failed (9.12). The device is a stand-in (test/classes.tsx). What a finger does to a
// card is the kit's to prove, and where the buttons stand is journey 3's.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('next/navigation', () => import('../../../test/address'));
vi.mock('../../../lib/sentry/report', () => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
vi.mock('@attendo/ui/components/moving-mascot', () => import('../../../test/classes'));
vi.mock('../../academics', () => import('../../../test/classes'));
vi.mock('../../calendar', () => import('../../../test/classes'));
vi.mock('../mark-store', () => import('../../../test/classes'));

const YESTERDAY = '2026-09-14';
const TOMORROW = '2026-09-16';

// Before the first test, whose 5 seconds this could take on a busy computer.
beforeAll(() => Promise.all([import('./classes'), import('./swipe')]), 30_000);
beforeEach(() => {
  givenClasses();
  device.term = {
    subjects: [OS, MATHS, DSA],
    marks: [...past('dsa', 3, 4), ...past('os', 1, 4)],
  };
});
afterEach(() => {
  leaveClasses();
  vi.restoreAllMocks();
});

async function openSwipe(query = '') {
  await openClasses(`?mode=swipe${query}`);
  await waitFor(() => {
    expect(document.querySelector('.ui-swipe')).not.toBeNull();
  });
}

/** The card in front; the ones behind it are out of reach. */
const front = () => {
  const card = document.querySelector<HTMLElement>('.ui-swipe__card:not([inert])');
  return card && within(card);
};
const inFront = () => front()?.getByRole('heading', { level: 2 }).textContent ?? null;

const cards = () => [...document.querySelectorAll<HTMLElement>('.ui-swipe__card')];

/** One of Swipe's own: the list's toast, outside `main`, has an "Undo" too while it leaves. */
const button = (name: string) => within(screen.getByRole('main')).getByRole('button', { name });
const MARKS = ['Absent', 'No class', 'Present', 'Present ×2'];
const off = (name: string) => button(name).ariaDisabled === 'true';
const press = (name: string) => userEvent.setup().click(button(name));

/** What the device has for a subject on a day. */
function markOf(subjectId: string, date = TODAY): Mark | null {
  const mark = device.term?.marks.find((one) => one.subject_id === subjectId && one.date === date);
  return mark ? { status: mark.status, sessions: mark.sessions } : null;
}

const key = (name: string, how: KeyboardEventInit = {}, on: Element = document.body) =>
  fireEvent.keyDown(on, { key: name, ...how });
const undoKey = () => key('z', { ctrlKey: true });

const heard = () => screen.getByRole('status').textContent;

describe('ATT-F-020 the stack', () => {
  it('ATT-F-020 has the day’s unmarked subjects, A to Z, and says what the list says', async () => {
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'maths', date: TODAY },
      { status: 'present', sessions: 1 },
    );
    await openSwipe();
    expect(inFront()).toBe('DSA');
    const { name } = DSA;
    for (const text of [name, '75%', 'Close to 75%', "Don't miss the next class"]) {
      expect(front()?.getByText(text)).toBeTruthy();
    }
    await press('Present');
    expect(inFront()).toBe('OS');
    await press('Absent');
    expect(inFront()).toBeNull();
  });

  it.each<[string, string, Mark, string]>([
    ['Present', 'ArrowRight', { status: 'present', sessions: 1 }, 'translate(120%, '],
    ['Absent', 'ArrowLeft', { status: 'absent', sessions: 1 }, 'translate(-120%, '],
    ['No class', 'ArrowDown', { status: 'cancelled', sessions: 1 }, ', 120%)'],
    ['Present ×2', 'ArrowUp', { status: 'present', sessions: 2 }, ', -120%)'],
  ])('ATT-F-020 "%s" and the %s key mark the card in front', async (name, arrow, mark, gone) => {
    await openSwipe();
    await press(name);
    expect(markOf('dsa')).toEqual(mark);
    expect(inFront()).toBe('Maths');
    // Off to its side.
    expect(cards()[0]?.style.transform).toContain(gone);
    expect(button(name).getAttribute('aria-keyshortcuts')).toBe(arrow);
    // Prevented: the page doesn't scroll.
    expect(key(arrow)).toBe(false);
    await waitFor(() => {
      expect(markOf('maths')).toEqual(mark);
    });
    expect(inFront()).toBe('OS');
  });

  it('ATT-F-020 a swipe marks it too', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(350);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(150);
    HTMLElement.prototype.setPointerCapture = vi.fn();
    await openSwipe();
    const card = document.querySelector('.ui-swipe__card:not([inert])') ?? document.body;
    const finger = { pointerId: 1, isPrimary: true, button: 0, buttons: 1, clientY: 0 };
    fireEvent.pointerDown(card, { ...finger, clientX: 0 });
    fireEvent.pointerMove(card, { ...finger, clientX: -120 });
    const stamps = [...card.querySelectorAll<HTMLElement>('.ui-swipe__stamp')];
    expect(stamps.map((stamp) => stamp.textContent)).toEqual([
      'PRESENT',
      'ABSENT',
      'NO CLASS',
      'PRESENT ×2',
    ]);
    const shown = stamps.filter((stamp) => stamp.style.opacity !== '0');
    expect(shown.map((stamp) => stamp.textContent)).toEqual(['ABSENT']);
    fireEvent.pointerUp(card, { ...finger, clientX: -120 });
    await waitFor(() => {
      expect(markOf('dsa')).toEqual({ status: 'absent', sessions: 1 });
    });
    expect(inFront()).toBe('Maths');
  });

  it('ATT-F-020 the card in front stays there when one before it comes back', async () => {
    device.term = withMark(
      device.term ?? { subjects: [], marks: [] },
      { subjectId: 'dsa', date: TODAY },
      { status: 'present', sessions: 1 },
    );
    await openSwipe();
    expect(inFront()).toBe('Maths');
    // Cleared on another device.
    pulled({ subjects: [OS, MATHS, DSA], marks: past('dsa', 3, 4) });
    expect(inFront()).toBe('Maths');
    await press('Present');
    expect(inFront()).toBe('DSA');
  });

  it('MOT-U-007 another day has a stack of its own: no card of this one flies in or off', async () => {
    await openSwipe();
    await press('Present');
    const [dsa] = cards();
    await userEvent.setup().click(screen.getByRole('radio', { name: /^Mon, 14 Sep/u }));
    expect(inFront()).toBe('DSA');
    expect(cards()).not.toContain(dsa);
  });
});

describe('8.4 the switch between List and Swipe', () => {
  it('8.4 opens the list, keeps the choice in the address, and leaves the day alone', async () => {
    const user = userEvent.setup();
    await openClasses(`?date=${YESTERDAY}`);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    await user.click(screen.getByRole('radio', { name: 'Swipe' }));
    await waitFor(() => {
      expect(inFront()).toBe('DSA');
    });
    expect(screen.queryByRole('listitem')).toBeNull();
    // Its buttons are the last thing on the page.
    expect(screen.queryByTestId('add-subject')).toBeNull();
    await waitFor(() => {
      expect(window.location.search).toBe(`?date=${YESTERDAY}&mode=swipe`);
    });
    await user.click(screen.getByRole('radio', { name: 'List' }));
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    // The keys are the page's own again.
    expect(key('ArrowRight')).toBe(true);
    expect(markOf('dsa', YESTERDAY)).toBeNull();
    await waitFor(() => {
      expect(window.location.search).toBe(`?date=${YESTERDAY}`);
    });
  });

  it('A11Y-N-001 the switch keeps its arrow keys for whoever came to it with the Tab key', async () => {
    const user = userEvent.setup();
    await openSwipe();
    const swipe = screen.getByRole('radio', { name: 'Swipe' });
    await user.tab();
    await user.click(swipe);
    expect(document.activeElement).toBe(swipe);
    // A mouse leaves the focus there too, and then the arrows are the cards'.
    await user.keyboard('{ArrowRight}');
    expect(inFront()).toBe('Maths');
    expect(markOf('dsa')).toEqual({ status: 'present', sessions: 1 });

    await user.tab();
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(swipe);
    // A press that moves no focus, such as a finger that pans the strip, changes nothing.
    fireEvent.pointerDown(document.body);
    await user.keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    // Swipe opened from the keyboard: the next arrow is still the switch's.
    await user.keyboard('{ArrowRight}');
    expect(inFront()).toBe('Maths');
    await user.keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(markOf('maths')).toBeNull();
  });

  it('A11Y-N-001 Ctrl+Z undoes from there too, and the arrows mark from the buttons', async () => {
    const user = userEvent.setup();
    await openSwipe();
    button('Undo').focus();
    await user.tab();
    expect(document.activeElement).toBe(button('Absent'));
    await user.keyboard('{ArrowRight}');
    expect(markOf('dsa')).toEqual({ status: 'present', sessions: 1 });
    await user.tab({ shift: true });
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Swipe' }));
    await user.keyboard('{Control>}z{/Control}');
    expect(inFront()).toBe('DSA');
    expect(markOf('dsa')).toBeNull();
    // With nothing left to undo it is the browser's.
    expect(key('z', { ctrlKey: true }, screen.getByRole('radio', { name: 'Swipe' }))).toBe(true);
  });

  it('A11Y-N-001 the switch keeps them too when a screen reader moved the focus there', async () => {
    await openSwipe();
    screen.getByRole('radio', { name: 'Swipe' }).focus();
    await userEvent.setup().keyboard('{ArrowLeft}');
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(markOf('dsa')).toBeNull();
  });

  it('8.4 the arrows are the cards’ as soon as these are in the page', () => {
    const act = vi.fn(() => true);
    const Cards = () => {
      useSwipeKeys(act);
      return null;
    };
    const Page = () => {
      // It runs before the browser draws them.
      useLayoutEffect(() => {
        key('ArrowRight');
      }, []);
      return <Cards />;
    };
    render(<Page />);
    expect(act).toHaveBeenCalledWith('right');
  });

  it('ATT-F-020 a key acts once however long it is held, and leaves other places alone', async () => {
    await openSwipe();
    key('ArrowRight');
    // Still kept from the page, which would scroll.
    expect(key('ArrowRight', { repeat: true })).toBe(false);
    expect(inFront()).toBe('Maths');
    key('ArrowRight');
    undoKey();
    expect(key('z', { ctrlKey: true, repeat: true })).toBe(false);
    expect(inFront()).toBe('Maths');
    const elsewhere = document.body.appendChild(document.createElement('button'));
    expect(key('ArrowRight', {}, elsewhere)).toBe(true);
    elsewhere.remove();
    // Something on the page has used it already.
    const { target } = { target: button('Present') };
    target.addEventListener('keydown', (event) => {
      event.preventDefault();
    });
    key('ArrowRight', {}, target);
    expect(inFront()).toBe('Maths');
  });
});

describe('ATT-F-030 one undo for both modes', () => {
  const list = () => userEvent.setup().click(screen.getByRole('radio', { name: 'List' }));
  const swipe = () => userEvent.setup().click(screen.getByRole('radio', { name: 'Swipe' }));
  const inList = (short: string) =>
    within(screen.getByRole('heading', { level: 2, name: short }).closest('li') ?? document.body);

  it('ATT-F-030 DSA marked in the list, then undone in Swipe, is back in the stack', async () => {
    await openClasses();
    await userEvent.setup().click(inList('DSA').getByRole('button', { name: 'Present' }));
    await waitFor(() => {
      expect(markOf('dsa')).toEqual({ status: 'present', sessions: 1 });
    });
    await swipe();
    await waitFor(() => {
      expect(inFront()).toBe('Maths');
    });
    expect(off('Undo')).toBe(false);
    await press('Undo');
    expect(inFront()).toBe('DSA');
    await waitFor(() => {
      expect(markOf('dsa')).toBeNull();
    });
    expect(off('Undo')).toBe(true);
  });

  it('ATT-F-030 goes back one change at a time, the last one first, and puts it on top', async () => {
    await openSwipe();
    await press('Present');
    await press('Absent');
    await press('No class');
    expect(inFront()).toBeNull();
    undoKey();
    expect(inFront()).toBe('OS');
    undoKey();
    // Before it in the alphabet, but it was undone later.
    expect(inFront()).toBe('Maths');
    await press('Present ×2');
    expect(inFront()).toBe('OS');
    undoKey();
    undoKey();
    expect(inFront()).toBe('DSA');
    expect(off('Undo')).toBe(true);
    undoKey();
    await waitFor(() => {
      expect(['dsa', 'maths', 'os'].map((id) => markOf(id))).toEqual([null, null, null]);
    });
  });

  it('ATT-F-030 gives a subject its last mark back, which keeps it out of the stack', async () => {
    const user = userEvent.setup();
    await openClasses();
    await user.click(inList('DSA').getByRole('button', { name: 'Present' }));
    await user.click(inList('DSA').getByRole('button', { name: 'Absent' }));
    await swipe();
    await waitFor(() => {
      expect(inFront()).toBe('Maths');
    });
    await press('Undo');
    expect(inFront()).toBe('Maths');
    expect(heard()).toContain('Undone. DSA: 80%.');
    await waitFor(() => {
      expect(markOf('dsa')).toEqual({ status: 'present', sessions: 1 });
    });
  });

  it('ATT-F-030 shows the day that it changes, with that card in front', async () => {
    await openSwipe(`&date=${YESTERDAY}`);
    key('ArrowRight');
    key('ArrowRight');
    await userEvent.setup().click(screen.getByRole('radio', { name: /, today$/u }));
    expect(inFront()).toBe('DSA');
    await press('Undo');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /^Mon, 14 Sep/u }).checked).toBe(
      true,
    );
    expect(inFront()).toBe('Maths');
    expect(heard()).toMatch(/^Undone\. Maths: 0%\. .+Mon, 14 Sept?Next: Maths$/u);
    await waitFor(() => {
      expect(markOf('maths', YESTERDAY)).toBeNull();
    });
    expect(markOf('dsa', YESTERDAY)).toEqual({ status: 'present', sessions: 1 });
  });

  it('ATT-F-030 what the list’s toast undid isn’t undone again', async () => {
    const user = userEvent.setup();
    await openClasses();
    await user.click(inList('OS').getByRole('button', { name: 'Present' }));
    await screen.findByText('Marked OS present');
    await user.click(inList('DSA').getByRole('button', { name: 'Present' }));
    await screen.findByText('Marked DSA present');
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await swipe();
    await waitFor(() => {
      expect(inFront()).toBe('DSA');
    });
    await press('Undo');
    await waitFor(() => {
      expect(markOf('os')).toBeNull();
    });
    expect(off('Undo')).toBe(true);
  });

  it('ATT-F-030 the toast goes with the list: Swipe has its own button', async () => {
    await openClasses();
    await userEvent.setup().click(inList('DSA').getByRole('button', { name: 'Present' }));
    await screen.findByText('Marked DSA present');
    await swipe();
    await waitFor(() => {
      expect(screen.queryByText('Marked DSA present')).toBeNull();
    });
    expect(screen.getAllByRole('button', { name: 'Undo' })).toHaveLength(1);
    await press('Present');
    await waitFor(() => {
      expect(markOf('maths')).not.toBeNull();
    });
    expect(screen.queryByText('Marked Maths present')).toBeNull();
    // In the list again, its toast is for its own marks.
    await list();
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('ATT-F-030 only what was saved can be undone', async () => {
    device.broken = true;
    await openSwipe();
    await press('Present');
    await screen.findByRole('alert');
    expect(off('Undo')).toBe(true);
  });

  it('SYS-900 an undo that couldn’t be saved is the next one again', async () => {
    await openSwipe();
    await press('Present');
    await waitFor(() => {
      expect(markOf('dsa')).not.toBeNull();
    });
    device.broken = true;
    await press('Undo');
    expect((await screen.findByRole('alert')).textContent).toContain('DSA: ');
    expect(heard()).toBe('');
    // Still marked, so it is not in the stack.
    expect(inFront()).toBe('Maths');
    device.broken = false;
    await press('Undo');
    expect(inFront()).toBe('DSA');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
    expect(markOf('dsa')).toBeNull();
  });

  it('SYS-900 one that a later undo has overtaken doesn’t come back', async () => {
    const user = userEvent.setup();
    await openClasses();
    await user.click(inList('DSA').getByRole('button', { name: 'Present' }));
    await user.click(inList('DSA').getByRole('button', { name: 'Absent' }));
    await swipe();
    await waitFor(() => {
      expect(inFront()).toBe('Maths');
    });
    // Two quick ones, of which only the first can't be saved: DSA is unmarked, as at the start.
    device.broken = 'once';
    undoKey();
    undoKey();
    expect(inFront()).toBe('DSA');
    await waitFor(() => {
      expect(markOf('dsa')).toBeNull();
    });
    expect(off('Undo')).toBe(true);
  });

  it('ATT-302 one whose subject is archived isn’t tried again, so the ones before it can be', async () => {
    await openSwipe();
    await press('Present');
    await press('Present');
    await waitFor(() => {
      expect(markOf('maths')).not.toBeNull();
    });
    pulled({ subjects: [OS, DSA], marks: device.term?.marks ?? [] });
    device.refusal = 'ATT-302';
    await press('Undo');
    expect((await screen.findByRole('alert')).textContent).toContain(
      'Maths: That subject was archived. Restore it to mark attendance. (ATT-302)',
    );
    expect(heard()).toBe('');
    expect(inFront()).toBe('OS');
    device.refusal = null;
    await press('Undo');
    expect(inFront()).toBe('DSA');
    expect(off('Undo')).toBe(true);
  });
});

describe('9.12 A11Y-N-001 what Swipe says', () => {
  const moods = () => screen.getAllByTestId('mascot').map((mascot) => mascot.textContent);

  it('9.12 "All caught up!" when every subject is marked, with one happy Phosphate', async () => {
    await openSwipe();
    for (const name of ['Present', 'Absent', 'No class']) {
      expect(screen.queryByText('All caught up!', { selector: 'h2' })).toBeNull();
      await press(name);
    }
    expect(screen.getByRole('heading', { level: 2, name: 'All caught up!' })).toBeTruthy();
    expect(screen.getByText(/^Every subject is marked for Tue, 15 Sept?\.$/u)).toBeTruthy();
    // The one in the header is for screens that are too low for the big one.
    expect(moods()).toEqual(['phosphate happy', 'phosphate happy']);
    // Nothing to mark, but the button that did it keeps the focus.
    expect(MARKS.map(off)).toEqual([true, true, true, true]);
    expect(document.activeElement).toBe(button('No class'));
    const marks = device.term?.marks;
    await press('Present');
    // The page may scroll with them now, but the switch doesn't move.
    expect(key('ArrowRight')).toBe(true);
    const swipe = screen.getByRole('radio', { name: 'Swipe' });
    await userEvent.setup().click(swipe);
    expect(key('ArrowRight', {}, swipe)).toBe(false);
    expect(device.term?.marks).toBe(marks);
    undoKey();
    expect(inFront()).toBe('OS');
    expect(MARKS.map(off)).toEqual([false, false, false, false]);
  });

  it('ATT-F-012 a day to come has its stack, but nothing marks it, and it says why', async () => {
    await openSwipe();
    await press('Present');
    await userEvent.setup().click(screen.getByRole('radio', { name: /^Wed, 16 Sep/u }));
    expect(screen.getByText('You can mark this day when it comes.')).toBeTruthy();
    expect(inFront()).toBe('DSA');
    expect(document.querySelector('.ui-swipe--read-only')).not.toBeNull();
    expect(MARKS.map(off)).toEqual([true, true, true, true]);
    await press('Present');
    key('ArrowRight');
    expect(inFront()).toBe('DSA');
    expect(markOf('dsa', TOMORROW)).toBeNull();
    // Today's mark can still be undone from here.
    await press('Undo');
    expect(screen.getByRole<HTMLInputElement>('radio', { name: /, today$/u }).checked).toBe(true);
    await waitFor(() => {
      expect(markOf('dsa')).toBeNull();
    });
  });

  it('A11Y-N-001 names whose buttons they are, and tells what each mark did and what comes next', async () => {
    await openSwipe();
    const group = () => screen.getAllByRole('group').map((one) => one.ariaLabel);
    expect(group()).toEqual([expect.stringMatching(/^DSA, Tue, 15 Sept?$/u)]);
    expect(heard()).toBe('');
    await press('Present');
    expect(heard()).toBe("DSA: 80%. Don't miss the next classNext: Maths");
    expect(group()).toEqual([expect.stringMatching(/^Maths, Tue, 15 Sept?$/u)]);
    await press('Undo');
    // With its day, which may be another one.
    expect(heard()).toMatch(
      /^Undone\. DSA: 75%\. Don't miss the next classTue, 15 Sept?Next: DSA$/u,
    );
    for (let subject = 0; subject < 3; subject += 1) key('ArrowRight');
    expect(heard()).toBe('OS: 40%. Attend the next 10All caught up!');
    expect(group()).toEqual([expect.stringMatching(/^Tue, 15 Sept?$/u)]);
    // Another day has nothing to tell yet, and this one doesn't tell it twice.
    await userEvent.setup().click(screen.getByRole('radio', { name: /^Mon, 14 Sep/u }));
    expect(heard()).toBe('');
    await userEvent.setup().click(screen.getByRole('radio', { name: /, today/u }));
    expect(heard()).toBe('');
  });

  it('SYS-900 a mark that couldn’t be saved brings its card back, and says whose it was', async () => {
    device.broken = true;
    await openSwipe();
    await press('Present');
    const note = await screen.findByRole('alert');
    expect(note.textContent).toContain('DSA: ');
    expect(note.textContent).toContain('(SYS-900)');
    expect(heard()).toBe('');
    // It waits behind the one that is in front by now.
    expect(inFront()).toBe('Maths');
    device.broken = false;
    await press('Present');
    expect(inFront()).toBe('DSA');
    expect(screen.getByRole('alert').textContent).toContain('DSA: ');
    await press('Present');
    await waitFor(() => {
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('ATT-302 an archived subject leaves the stack, and the note says which it was', async () => {
    await openSwipe();
    device.refusal = 'ATT-302';
    await press('Present');
    await screen.findByRole('alert');
    pulled({ subjects: [OS, MATHS], marks: past('os', 0, 4) });
    expect(screen.getByRole('alert').textContent).toContain('DSA: That subject was archived.');
    device.refusal = null;
    await press('Present');
    await press('Absent');
    expect(screen.getByRole('heading', { level: 2, name: 'All caught up!' })).toBeTruthy();
    // It can't be marked, so it doesn't count: happy, like the one of any other day that is done.
    expect(moods()).toEqual(['phosphate happy', 'phosphate happy']);
  });
});
