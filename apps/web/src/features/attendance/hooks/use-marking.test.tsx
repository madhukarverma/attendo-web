// @vitest-environment jsdom
import type { Mark } from '@attendo/core';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ClassRow } from '../class-rows';
import type { MarkRefusal } from '../mark-store';
import { withMark, type TermMarks } from '../term-marks';

// PERF-N-004: a press shows at the tap, before the device has it, and stays until the device has
// given it back; one that saved nothing is taken back, with the reason.

vi.mock('../../../lib/sync/sync-provider', () => ({ useDeviceSync: () => ({ userId: 'user-1' }) }));
const sentry = vi.hoisted(() => ({ reportError: vi.fn() }));
vi.mock('../../../lib/sentry/report', () => sentry);
const store = vi.hoisted(() => ({ saveMark: vi.fn() }));
vi.mock('../mark-store', () => store);

const { useMarking } = await import('./use-marking');
type Marking = ReturnType<typeof useMarking>;

/** A press on this subject's card; the row is only handed back with a failure. */
const on = (subjectId: string, date = '2026-09-15') => ({
  subjectId,
  date,
  timezone: 'Asia/Kolkata',
  row: { id: subjectId } as ClassRow,
});
const dsa = on('dsa');
const os = on('os');
const maths = on('maths');
const one: Mark = { status: 'present', sessions: 1 };
const two: Mark = { status: 'present', sessions: 2 };
const absent: Mark = { status: 'absent', sessions: 1 };

/** The saves under way, oldest first: each finishes when the test says so. */
let saves: {
  finish: (refusal?: MarkRefusal) => Promise<void>;
  fail: (error?: Error) => Promise<void>;
}[];

function show(device: TermMarks | null = { subjects: [], marks: [] }) {
  const view = renderHook((read: TermMarks | null) => useMarking(read), { initialProps: device });
  return {
    failures: () =>
      view.result.current.failures.map(({ target, code }) => [target.subjectId, code]),
    marking: () => view.result.current,
    /** The day's mark on the screen. */
    mark: ({ subjectId }: typeof dsa) => {
      const mark = view.result.current.shown?.marks.find((shown) => shown.subject_id === subjectId);
      return mark ? { status: mark.status, sessions: mark.sessions } : null;
    },
    /** Gives why nothing was saved, in the end; null once it is. */
    press: (...press: Parameters<Marking['mark']>) => {
      let failure: ReturnType<Marking['mark']> = Promise.resolve(null);
      act(() => {
        failure = view.result.current.mark(...press);
      });
      return failure;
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
  store.saveMark.mockReset().mockImplementation(
    () =>
      new Promise<MarkRefusal | null>((resolve, reject) => {
        const settle = (answer: () => void) =>
          act(async () => {
            answer();
            await new Promise((done) => setTimeout(done, 0));
          });
        saves.push({
          finish: (refusal) =>
            settle(() => {
              resolve(refusal ?? null);
            }),
          fail: (error = new Error('QuotaExceededError')) =>
            settle(() => {
              reject(error);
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
    void screen.press(dsa, one);
    expect(screen.mark(dsa)).toEqual(one);
    await saving(1);
    expect(store.saveMark).toHaveBeenCalledExactlyOnceWith('user-1', dsa, one);
    await saves[0]?.finish();
    // Saved, but not read back yet: no flash of the old mark.
    expect(screen.mark(dsa)).toEqual(one);
    screen.read(term([dsa, one]));
    expect(screen.mark(dsa)).toEqual(one);
    // From here on it is the device's to say, such as a change made on another device.
    screen.read(term());
    expect(screen.mark(dsa)).toBeNull();
  });

  it('a second press doesn’t wait for the first, on the same subject or another', async () => {
    const screen = show();
    void screen.press(dsa, one);
    void screen.press(dsa, two);
    void screen.press(os, absent);
    expect(screen.mark(dsa)).toEqual(two);
    expect(screen.mark(os)).toEqual(absent);
    await saving(3);
    await saves[0]?.finish();
    // The device gives back the first press while the others are still being saved.
    screen.read(term([dsa, one]));
    expect(screen.mark(dsa)).toEqual(two);
    expect(screen.mark(os)).toEqual(absent);
    void screen.press(dsa, null);
    expect(screen.mark(dsa)).toBeNull();
  });

  it('another change on the device meanwhile, such as a pull’s, leaves it standing', async () => {
    const screen = show();
    void screen.press(dsa, one);
    await saving(1);
    screen.read(term([os, absent]));
    expect(screen.mark(dsa)).toEqual(one);
    expect(screen.mark(os)).toEqual(absent);
    await saves[0]?.finish();
    screen.read(term([os, absent], [dsa, one]));
    expect(screen.mark(dsa)).toEqual(one);
  });
});

describe('ATT-F-030 a press gives its answer', () => {
  it('ATT-F-030 none when it was saved, else why not, so only one that was can be undone', async () => {
    const screen = show();
    const answers = [screen.press(dsa, one), screen.press(os, one), screen.press(maths, one)];
    await saving(3);
    await saves[0]?.finish();
    await saves[1]?.finish('ATT-301');
    await saves[2]?.fail();
    expect(await Promise.all(answers)).toEqual([null, 'ATT-301', 'SYS-900']);
  });
});

describe('ATT-301 ATT-302 SYS-900 a press that saved nothing', () => {
  it.each(['ATT-301', 'ATT-302'] as const)('%s takes the press back and says why', async (code) => {
    const screen = show(term([dsa, one]));
    void screen.press(dsa, absent);
    await saving(1);
    await saves[0]?.finish(code);
    expect(screen.mark(dsa)).toEqual(one);
    expect(screen.marking().failures).toEqual([{ target: dsa, code }]);
    expect(sentry.reportError).not.toHaveBeenCalled();
  });

  it('SYS-900 a device that can’t save takes it back too, and it is reported', async () => {
    const screen = show();
    void screen.press(dsa, one);
    await saving(1);
    const full = new Error('QuotaExceededError');
    await saves[0]?.fail(full);
    expect(screen.mark(dsa)).toBeNull();
    expect(screen.failures()).toEqual([['dsa', 'SYS-900']]);
    await vi.waitFor(() => {
      expect(sentry.reportError).toHaveBeenCalledExactlyOnceWith(full, 'SYS-900');
    });
  });

  it('SYS-900 every subject says so, each until it is pressed again', async () => {
    const screen = show();
    for (const target of [dsa, os, maths]) void screen.press(target, one);
    await saving(3);
    for (const save of saves) await save.fail();
    expect(screen.failures()).toEqual([
      ['dsa', 'SYS-900'],
      ['os', 'SYS-900'],
      ['maths', 'SYS-900'],
    ]);
    // It goes at the tap, so a screen reader hears it again if this press fails too.
    void screen.press(os, one);
    expect(screen.failures()).toEqual([
      ['dsa', 'SYS-900'],
      ['maths', 'SYS-900'],
    ]);
    // Two quick ones that both fail are one reason.
    void screen.press(os, two);
    await saving(5);
    await saves[3]?.fail();
    await saves[4]?.fail();
    expect(screen.failures()).toHaveLength(3);
  });

  it('SYS-900 a day says so also when another day of the subject has been saved since', async () => {
    const screen = show();
    void screen.press(on('dsa', '2026-09-14'), one);
    void screen.press(dsa, one);
    await saving(2);
    await saves[0]?.fail();
    await saves[1]?.finish();
    expect(screen.marking().failures).toMatchObject([
      { target: { subjectId: 'dsa', date: '2026-09-14' }, code: 'SYS-900' },
    ]);
  });

  it('SYS-900 says nothing once a later press on the day has been saved', async () => {
    const screen = show();
    void screen.press(dsa, one);
    void screen.press(dsa, two);
    await saving(2);
    await saves[0]?.fail();
    expect(screen.failures()).toEqual([['dsa', 'SYS-900']]);
    expect(screen.mark(dsa)).toEqual(two);
    await saves[1]?.finish();
    expect(screen.failures()).toEqual([]);
    screen.read(term([dsa, two]));
    expect(screen.mark(dsa)).toEqual(two);
  });

  it('a press between two that were saved is the only one taken back', async () => {
    const screen = show();
    void screen.press(dsa, one);
    void screen.press(dsa, two);
    void screen.press(os, one);
    await saving(3);
    await saves[0]?.finish();
    await saves[1]?.finish('ATT-302');
    await saves[2]?.finish();
    expect(screen.mark(dsa)).toEqual(one);
    expect(screen.mark(os)).toEqual(one);
    expect(screen.failures()).toEqual([['dsa', 'ATT-302']]);
  });
});
