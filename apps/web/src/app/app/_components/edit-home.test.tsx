// @vitest-environment jsdom
import type { HomeLayout } from '@attendo/db';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../../messages/en.json';
import {
  forgetHomeLayout,
  mirrorHomeLayout,
  parseHomeLayout,
  storedHomeText,
} from '../../../lib/appearance/home-layout';
import { sheetCopy } from '../../../lib/form-sheet/copy-server';
import { later } from '../../../test/later';
import { EditHome } from './edit-home';
import type { NamedCard } from './home-copy';

// "Edit Home" (HOME-F-002, Stage 3 clarification g). What a press makes of the layout is core's
// (packages/core/src/home/layout.test.ts); that it reaches the student's other devices is
// integration/home.test.ts's.

vi.mock('next-intl/server', () => import('../../../test/intl'));
vi.mock('../../../lib/sync/sync-provider', () => import('../../../test/classes'));
const row = vi.hoisted(() => ({ state: 'ready' }));
vi.mock('../../../lib/appearance/use-preferences', () => ({ usePreferences: () => ({ ...row }) }));
const device = vi.hoisted(() => ({ savePreferences: vi.fn() }));
vi.mock('../../../lib/appearance/device-preferences', () => device);
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);

// The sheet loads on the first press; here it is ready, so no test waits for Vite to build it.
await import('./edit-home-sheet');
const copy = { ...(await sheetCopy()), ...messages.home.edit };
const CARDS: NamedCard[] = [
  { id: 'attendance', name: 'Attendance' },
  { id: 'next_class', name: 'Next class' },
  { id: 'exams', name: 'Exams' },
];
/** 6.6's, with the cards that later stages build. */
const FIRST: HomeLayout = {
  order: ['attendance', 'next_class', 'focus', 'exams'],
  hidden: ['focus'],
};

const user = userEvent.setup();
const button = (name: string) => screen.getByRole('button', { name });
const box = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const stored = () => parseHomeLayout(storedHomeText(), 'user-1');
/** The cards in the sheet, from the top. */
const listed = () =>
  within(screen.getByRole('dialog', { name: 'Edit Home' }))
    .getAllByRole('listitem')
    .map((row) => row.firstElementChild?.textContent);

async function open() {
  render(<EditHome copy={copy} cards={CARDS} />);
  await user.click(button('Edit Home'));
  await screen.findByRole('dialog', { name: 'Edit Home' });
}

beforeEach(() => {
  device.savePreferences.mockReset().mockResolvedValue(undefined);
  sentry.reportError.mockReset();
  mirrorHomeLayout('user-1', FIRST);
  row.state = 'ready';
});
afterEach(() => {
  cleanup();
  forgetHomeLayout();
});

describe('8.3 "Edit Home"', () => {
  it('HOME-F-002 hides and shows a card at once, and saves each change', async () => {
    await open();
    expect(listed()).toEqual(['Attendance', 'Next class', 'Exams']);
    expect(box('Show Exams').checked).toBe(true);
    await user.click(box('Show Exams'));
    expect(box('Show Exams').checked).toBe(false);
    const hidden = { ...FIRST, hidden: ['focus', 'exams'] };
    expect(stored()).toEqual(hidden);
    expect(device.savePreferences).toHaveBeenLastCalledWith('user-1', { home_layout: hidden });
    await user.click(box('Show Exams'));
    expect(stored()).toEqual(FIRST);
    // Still in the sheet, which the student closes.
    expect(listed()).toEqual(['Attendance', 'Next class', 'Exams']);
  });

  it('HOME-F-002 A11Y a card moves up and down past those that exist; the focus goes with it, and it is said', async () => {
    await open();
    const up = button('Move Exams up');
    await user.click(up);
    expect(listed()).toEqual(['Attendance', 'Exams', 'Next class']);
    expect(document.activeElement).toBe(up);
    expect(screen.getByText('Exams is now card 2 of 3.').getAttribute('role')).toBe('status');
    await user.keyboard('{Enter}');
    expect(listed()).toEqual(['Exams', 'Attendance', 'Next class']);
    expect(screen.getByText('Exams is now card 1 of 3.')).toBeDefined();
    // At the top: the button is off, keeps the focus, and a press changes nothing.
    expect(document.activeElement).toBe(up);
    expect(up.getAttribute('aria-disabled')).toBe('true');
    await user.keyboard('{Enter}');
    expect(device.savePreferences).toHaveBeenCalledTimes(2);
    await user.click(button('Move Exams down'));
    expect(listed()).toEqual(['Attendance', 'Exams', 'Next class']);
    // The card of a later stage keeps its place among them.
    expect(stored()?.order).toContain('focus');
  });

  it('HOME-F-002 it isn’t there until this page knows the student’s row, whatever the copy says', () => {
    row.state = 'loading';
    expect(stored()).toEqual(FIRST);
    const { rerender } = render(<EditHome copy={copy} cards={CARDS} />);
    expect(screen.queryByRole('button')).toBeNull();
    row.state = 'ready';
    rerender(<EditHome copy={copy} cards={[...CARDS]} />);
    expect(button('Edit Home')).toBeDefined();
  });

  it('17.1 says in the sheet when a change can’t be saved, and stops with the next one that is', async () => {
    await open();
    const error = new Error('QuotaExceededError');
    device.savePreferences.mockRejectedValueOnce(error);
    await user.click(box('Show Exams'));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('SYS-900');
    await waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(error, 'SYS-900');
    });
    await user.click(box('Show Exams'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('17.1 says nothing of a change that failed when a later one holds it too', async () => {
    await open();
    const failing = later<never>();
    device.savePreferences.mockReturnValueOnce(failing.promise);
    await user.click(box('Show Exams'));
    await user.click(box('Show Next class'));
    failing.fail(new Error('AbortError'));
    await waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(stored()?.hidden).toEqual(['focus', 'exams', 'next_class']);
  });
});
