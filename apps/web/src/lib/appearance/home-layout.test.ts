// @vitest-environment jsdom
import type { HomeLayout } from '@attendo/db';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../test/later';
import { runPrepaint } from '../../test/prepaint';
import { forgetAppearance } from './appearance';
import {
  forgetHomeLayout,
  homeRowRead,
  mirrorHomeLayout,
  parseHomeLayout,
  saveHomeLayout,
  storedHomeText,
  subscribeHome,
} from './home-layout';

// HOME-F-002: which cards Home has, on this device. The row itself, and the student's other
// devices, are integration/home.test.ts's.

const device = vi.hoisted(() => ({ savePreferences: vi.fn() }));
vi.mock('./device-preferences', () => device);

const EXAMS_FIRST: HomeLayout = { order: ['exams', 'attendance'], hidden: ['attendance'] };
const AS_IT_WAS: HomeLayout = { order: ['attendance', 'exams'], hidden: [] };

const root = document.documentElement;
const stored = (student = 'user-1') => parseHomeLayout(storedHomeText(), student);
/** What the pre-paint script has said of a card: whether it shows, and its place. */
const placed = (card: string) =>
  ['', '-place'].map((part) => root.style.getPropertyValue(`--home-${card}${part}`));

afterEach(() => {
  vi.restoreAllMocks();
  device.savePreferences.mockReset();
  forgetHomeLayout();
  root.removeAttribute('style');
});

describe('HOME-F-002 the stored layout', () => {
  it('follows the row, tells who listens, and writes nothing when unchanged', () => {
    const write = vi.spyOn(Storage.prototype, 'setItem');
    const heard = vi.fn(() => [stored(), homeRowRead()]);
    const stop = subscribeHome(heard);
    expect([stored(), homeRowRead()]).toEqual([null, false]);
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    expect(heard).toHaveLastReturnedWith([EXAMS_FIRST, true]);
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    expect(write).toHaveBeenCalledTimes(1);
    // The row can't be known any more, as in a sign-out that fails halfway: the copy still can.
    mirrorHomeLayout('user-1', null);
    expect(heard).toHaveLastReturnedWith([EXAMS_FIRST, false]);
    forgetHomeLayout();
    expect(heard).toHaveLastReturnedWith([null, false]);
    stop();
  });

  it('is unknown while it can’t be read, and to another student', () => {
    const texts = ['', 'null', '7', '{', '[]', '{"order":[],"hidden":[]}'];
    const halves = [
      '{"student":"user-1","order":[]}',
      '{"student":"user-1","order":7,"hidden":[]}',
    ];
    for (const text of [...texts, ...halves]) {
      expect(parseHomeLayout(text, 'user-1')).toBeNull();
    }
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    expect(stored('user-2')).toBeNull();
  });

  it('of two quick changes the second shows, also while the row has only the first', async () => {
    const saves = [later(), later()] as const;
    for (const { promise } of saves) device.savePreferences.mockReturnValueOnce(promise);
    const [first, second] = [AS_IT_WAS, EXAMS_FIRST].map((next) => saveHomeLayout('user-1', next));
    expect(stored()).toEqual(EXAMS_FIRST);
    await vi.waitFor(() => {
      expect(device.savePreferences.mock.calls).toEqual([
        ['user-1', { home_layout: AS_IT_WAS }],
        ['user-1', { home_layout: EXAMS_FIRST }],
      ]);
    });
    saves[0].settle(undefined);
    await first;
    mirrorHomeLayout('user-1', AS_IT_WAS);
    expect(stored()).toEqual(EXAMS_FIRST);
    saves[1].settle(undefined);
    await second;
    expect(stored()).toEqual(EXAMS_FIRST);
  });

  it('one that can’t be saved is refused, and what the row has is in force again', async () => {
    mirrorHomeLayout('user-1', AS_IT_WAS);
    device.savePreferences.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await expect(saveHomeLayout('user-1', EXAMS_FIRST)).rejects.toThrow('QuotaExceededError');
    expect(stored()).toEqual(AS_IT_WAS);
  });

  it('is in force until a reload where the browser stores nothing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    expect(stored()).toEqual(EXAMS_FIRST);
  });

  it('4.4.9 sign-out forgets it with the appearance', () => {
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    forgetAppearance();
    expect(stored()).toBeNull();
    expect(window.localStorage).toHaveLength(0);
  });
});

describe('HOME-F-002 before the first paint', () => {
  it('the script says which cards show, and where', () => {
    mirrorHomeLayout('user-1', EXAMS_FIRST);
    runPrepaint('user-1');
    expect(placed('exams')).toEqual(['block', '0']);
    expect(placed('attendance')).toEqual(['none', '1']);
  });

  it.each([
    ['another student’s layout', '{"student":"user-2","order":["exams"],"hidden":[]}'],
    ['a layout of nobody', '{"order":["exams"],"hidden":[]}'],
    ['half a layout', '{"student":"user-1","order":7}'],
    ['nothing', 'null'],
    ['no JSON', '{'],
  ])('it says nothing of %s, and never fails', (_, text) => {
    window.localStorage.setItem('attendo-home', text);
    runPrepaint('user-1');
    expect(root.getAttribute('style') ?? '').toBe('');
    window.localStorage.clear();
  });
});
