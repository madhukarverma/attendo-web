// @vitest-environment jsdom
import { tapStatus, toggleDouble, type Mark } from '@attendo/core';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarkRefusal } from '../mark-store';
import { markOn, withMark, type TermMarks } from '../term-marks';

// PERF-N-004: a press shows at the tap, before the device has it, and stays until the device has
// given it back; one that saved nothing is taken back, with the reason.

vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => ({ userId: 'user-1' }) }));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
type Saved = { mark: Mark | null } | MarkRefusal;
const store = vi.hoisted(() => ({ changeMark: vi.fn() }));
vi.mock('../mark-store', () => store);

const { useMarking } = await import('./use-marking');

const DATE = '2026-09-15';
const dsa = { subjectId: 'dsa', date: DATE, timezone: 'Asia/Kolkata' };
const os = { ...dsa, subjectId: 'os' };
const present = (current: Mark | null) => tapStatus(current, 'present');
const absent = (current: Mark | null) => tapStatus(current, 'absent');
const one: Mark = { status: 'present', sessions: 1 };
const two: Mark = { status: 'present', sessions: 2 };

/** The saves under way, oldest first: each finishes when the test says so. */
let saves: { finish: (result: Saved) => Promise<void>; fail: (error: Error) => Promise<void> }[];

function show(device: TermMarks | null = { subjects: [], marks: [] }) {
  const view = renderHook((read: TermMarks | null) => useMarking(read), { initialProps: device });
  return {
    marking: () => view.result.current,
    /** The day's marks on the screen. */
    on: (target: typeof dsa) => {
      const { shown } = view.result.current;
      const mark = shown && markOn(shown, target);
      return mark && { status: mark.status, sessions: mark.sessions };
    },
    press: (...press: Parameters<ReturnType<typeof useMarking>['mark']>) => {
      act(() => {
        view.result.current.mark(...press);
      });
    },
    read: (term: TermMarks | null) => {
      view.rerender(term);
    },
  };
}

/** What the device gives back with these marks. */
const term = (...marks: [typeof dsa, Mark][]) =>
  marks.reduce<TermMarks>((all, [place, mark]) => withMark(all, place, mark), {
    subjects: [],
    marks: [],
  });

beforeEach(() => {
  saves = [];
  store.changeMark.mockReset().mockImplementation(
    () =>
      new Promise<Saved>((resolve, reject) => {
        saves.push({
          finish: (result) =>
            act(async () => {
              resolve(result);
              await new Promise((done) => setTimeout(done, 0));
            }),
          fail: (error) =>
            act(async () => {
              reject(error);
              await new Promise((done) => setTimeout(done, 0));
            }),
        });
      }),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const saving = (count: number) =>
  vi.waitFor(() => {
    expect(saves).toHaveLength(count);
  });

describe('PERF-N-004 marking shows at the tap', () => {
  it('stands from the tap until the device gives it back', async () => {
    const screen = show();
    screen.press(dsa, present);
    expect(screen.on(dsa)).toEqual(one);
    await saving(1);
    expect(store.changeMark).toHaveBeenCalledExactlyOnceWith('user-1', dsa, present);
    await saves[0]?.finish({ mark: one });
    // Saved, but not read back yet: no flash of the old mark.
    expect(screen.on(dsa)).toEqual(one);
    screen.read(term([dsa, one]));
    expect(screen.on(dsa)).toEqual(one);
    // From here on it is the device's to say, such as a change made on another device.
    screen.read(term());
    expect(screen.on(dsa)).toBeNull();
  });

  it('a second press starts from the first, and neither waits for the device', async () => {
    const screen = show();
    screen.press(dsa, present);
    screen.press(dsa, toggleDouble);
    screen.press(os, absent);
    expect(screen.on(dsa)).toEqual(two);
    expect(screen.on(os)).toEqual({ status: 'absent', sessions: 1 });
    await saving(3);
    await saves[0]?.finish({ mark: one });
    // The device gives back the first press while the others are still being saved.
    screen.read(term([dsa, one]));
    expect(screen.on(dsa)).toEqual(two);
    expect(screen.on(os)).toEqual({ status: 'absent', sessions: 1 });
    screen.press(dsa, present);
    expect(screen.on(dsa)).toBeNull();
  });

  it('shows what was saved when the device had another mark than the screen', async () => {
    const screen = show();
    screen.press(dsa, present);
    await saving(1);
    // Another device had marked it present meanwhile, so the same press cleared it.
    await saves[0]?.finish({ mark: null });
    expect(screen.on(dsa)).toBeNull();
  });

  it('does nothing before the device has been read', () => {
    const screen = show(null);
    screen.press(dsa, present);
    expect(screen.marking().shown).toBeNull();
    expect(store.changeMark).not.toHaveBeenCalled();
  });
});

describe('ATT-301 ATT-302 SYS-900 a press that saved nothing', () => {
  it.each(['ATT-301', 'ATT-302'] as const)('%s takes the press back and says why', async (code) => {
    const screen = show(term([dsa, one]));
    screen.press(dsa, absent);
    await saving(1);
    await saves[0]?.finish(code);
    expect(screen.on(dsa)).toEqual(one);
    expect(screen.marking().failure).toEqual({ target: dsa, code });
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it('SYS-900 a device that can’t save takes it back too, and it is reported', async () => {
    const screen = show();
    screen.press(dsa, present);
    await saving(1);
    const full = new Error('QuotaExceededError');
    await saves[0]?.fail(full);
    expect(screen.on(dsa)).toBeNull();
    expect(screen.marking().failure).toEqual({ target: dsa, code: 'SYS-900' });
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(full, 'SYS-900');
    });
  });

  it('the reason stays until its own subject is marked', async () => {
    const screen = show();
    screen.press(dsa, present);
    await saving(1);
    await saves[0]?.fail(new Error('QuotaExceededError'));
    screen.press(os, present);
    await saving(2);
    await saves[1]?.finish({ mark: one });
    expect(screen.marking().failure).not.toBeNull();
    screen.press(dsa, present);
    await saving(3);
    await saves[2]?.finish({ mark: one });
    expect(screen.marking().failure).toBeNull();
  });
});
