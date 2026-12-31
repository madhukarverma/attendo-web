// @vitest-environment jsdom
import type { HomeLayout } from '@attendo/db';
import { runInThisContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../test/later';
import { forgetAppearance, PREPAINT_SCRIPT } from './appearance';
import {
  forgetHomeLayout,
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
const stored = () => parseHomeLayout(storedHomeText());
/** What the pre-paint script has said of a card: whether it shows, and its place. */
const placed = (card: string) =>
  ['', '-place'].map((part) => root.style.getPropertyValue(`--home-${card}${part}`));

afterEach(() => {
  vi.restoreAllMocks();
  forgetHomeLayout();
  root.removeAttribute('style');
});

describe('HOME-F-002 the stored layout', () => {
  it('follows the row, tells who listens, and writes nothing when unchanged', () => {
    const heard = vi.fn();
    const stop = subscribeHome(heard);
    expect(stored()).toBeNull();
    mirrorHomeLayout(EXAMS_FIRST);
    mirrorHomeLayout(EXAMS_FIRST);
    expect(stored()).toEqual(EXAMS_FIRST);
    expect(heard).toHaveBeenCalledTimes(1);
    forgetHomeLayout();
    expect(stored()).toBeNull();
    stop();
  });

  it('is unknown while it can’t be read', () => {
    for (const text of ['', 'null', '7', '{', '[]', '{"order":[]}', '{"order":7,"hidden":[]}']) {
      expect(parseHomeLayout(text)).toBeNull();
    }
  });

  it('a change is in force at once, and a row that is older than it changes nothing', async () => {
    const saved = later();
    device.savePreferences.mockReturnValueOnce(saved.promise).mockResolvedValueOnce(undefined);
    const first = saveHomeLayout('user-1', AS_IT_WAS);
    const second = saveHomeLayout('user-1', EXAMS_FIRST);
    expect(stored()).toEqual(EXAMS_FIRST);
    await second;
    // The first of the two has reached the row.
    mirrorHomeLayout(AS_IT_WAS);
    expect(stored()).toEqual(EXAMS_FIRST);
    saved.settle(undefined);
    await first;
    expect(device.savePreferences.mock.calls).toEqual([
      ['user-1', { home_layout: AS_IT_WAS }],
      ['user-1', { home_layout: EXAMS_FIRST }],
    ]);
    mirrorHomeLayout(AS_IT_WAS);
    expect(stored()).toEqual(AS_IT_WAS);
  });

  it('one that can’t be saved is refused, and the row decides again', async () => {
    device.savePreferences.mockRejectedValueOnce(new Error('QuotaExceededError'));
    await expect(saveHomeLayout('user-1', EXAMS_FIRST)).rejects.toThrow('QuotaExceededError');
    mirrorHomeLayout(AS_IT_WAS);
    expect(stored()).toEqual(AS_IT_WAS);
  });

  it('is in force until a reload where the browser stores nothing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    mirrorHomeLayout(EXAMS_FIRST);
    expect(stored()).toEqual(EXAMS_FIRST);
  });

  it('4.4.9 sign-out forgets it with the appearance', () => {
    mirrorHomeLayout(EXAMS_FIRST);
    forgetAppearance();
    expect(stored()).toBeNull();
    expect(window.localStorage).toHaveLength(0);
  });
});

describe('HOME-F-002 before the first paint', () => {
  it('the script says which cards show, and where', () => {
    mirrorHomeLayout(EXAMS_FIRST);
    runInThisContext(PREPAINT_SCRIPT);
    expect(placed('exams')).toEqual(['block', '0']);
    expect(placed('attendance')).toEqual(['none', '1']);
  });

  it.each(['{', 'null', '{"order":7}'])('it says nothing of %s, and never fails', (text) => {
    window.localStorage.setItem('attendo-home', text);
    expect(() => {
      runInThisContext(PREPAINT_SCRIPT);
    }).not.toThrow();
    expect(root.getAttribute('style') ?? '').toBe('');
    window.localStorage.clear();
  });
});
