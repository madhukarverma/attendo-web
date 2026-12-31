import { createSummaryMemo, fixedClock } from '@attendo/core';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { PULLED_KEY } from './db';
import { deleteRow, saveRow } from './local-write';
import { PULL_PAGE_SIZE, pullChanges } from './pull';
import { FakeSyncServer } from './test-support/fake-server';
import {
  freshDatabase,
  markInput,
  movableClock,
  preferencesInput,
  subjectInput,
  USER,
} from './test-support/rows';
import { watchMeta, watchRow, watchRows } from './watch';

const clock = fixedClock('2026-09-15T09:00:00+05:30');
const db = freshDatabase();

afterEach(async () => {
  await db.user_preferences.clear();
  await db.subjects.clear();
  await db.attendance_marks.clear();
  await db.outbox.clear();
});

describe('4.4.4 a screen follows a row as it changes', () => {
  test('reports the row now, after each write, and nothing once stopped', async () => {
    const seen: (string | undefined)[] = [];
    const onError = vi.fn();
    const stop = watchRow(db, 'user_preferences', USER, (row) => seen.push(row?.theme), onError);
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined]);
    });

    await saveRow(db, 'user_preferences', preferencesInput({ theme: 'dark' }), clock);
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined, 'dark']);
    });
    await deleteRow(db, 'user_preferences', USER, clock);
    await vi.waitFor(() => {
      expect(seen).toHaveLength(3);
    });

    stop();
    await saveRow(db, 'user_preferences', preferencesInput({ theme: 'light' }), clock);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen).toHaveLength(3);
    expect(onError).not.toHaveBeenCalled();
  });

  test('a failed read goes to onError', async () => {
    const onError = vi.fn();
    // A table this database doesn't have: Dexie refuses the read.
    const stop = watchRow(db, 'unknown_table' as 'user_preferences', USER, vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    stop();
  });
});

describe('4.4.4 a screen follows a number that the app keeps on this device', () => {
  test('ACAD-F-002 undefined while there is none, then each one', async () => {
    const device = freshDatabase();
    const seen: (number | undefined)[] = [];
    const stop = watchMeta(device, 'later', (value) => seen.push(value), vi.fn());
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined]);
    });
    await device.meta.put({ key: 'later', value: 7 });
    await vi.waitFor(() => {
      expect(seen).toEqual([undefined, 7]);
    });
    stop();
  });
});

const TERM = '0190d6a2-0000-7000-8000-0000000000f1';
const OTHER_TERM = '0190d6a2-0000-7000-8000-0000000000f2';

describe('4.4.4 a screen follows a list as it changes (ONB-F-006)', () => {
  test("reports the term's rows in the order they were made, without deleted ones", async () => {
    const seen: string[][] = [];
    const onError = vi.fn();
    // UUID v7 ids sort by the time they were made.
    const later = movableClock();
    const first = subjectInput({ term_id: TERM, name: 'First' }, later);
    later.advance(1);
    const second = subjectInput({ term_id: TERM, name: 'Second' }, later);
    await saveRow(db, 'subjects', second, clock);
    await saveRow(db, 'subjects', first, clock);
    await saveRow(db, 'subjects', subjectInput({ term_id: OTHER_TERM, name: 'Elsewhere' }), clock);
    const stop = watchRows(
      db,
      'subjects',
      'term_id',
      [TERM],
      (rows) => seen.push(rows.map((row) => row.name)),
      onError,
    );
    await vi.waitFor(() => {
      expect(seen).toEqual([['First', 'Second']]);
    });

    await saveRow(db, 'subjects', { ...first, archived_at: clock.now().toISOString() }, clock);
    await vi.waitFor(() => {
      expect(seen).toHaveLength(2);
    });
    await deleteRow(db, 'subjects', second.id, clock);
    await vi.waitFor(() => {
      expect(seen.at(-1)).toEqual(['First']);
    });

    stop();
    await saveRow(db, 'subjects', subjectInput({ term_id: TERM, name: 'Late' }, clock), clock);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen.at(-1)).toEqual(['First']);
    expect(onError).not.toHaveBeenCalled();
  });

  test('a failed read goes to onError', async () => {
    const onError = vi.fn();
    const stop = watchRows(db, 'unknown_table' as 'subjects', 'term_id', [TERM], vi.fn(), onError);
    await vi.waitFor(() => {
      expect(onError).toHaveBeenCalled();
    });
    stop();
  });
});

describe('4.4.4 a screen follows marks, by day and by subject', () => {
  const DSA = '0190d6a2-1111-7000-8000-000000000001';
  const MATHS = '0190d6a2-1111-7000-8000-000000000002';
  const LAB = '0190d6a2-1111-7000-8000-000000000003';

  test('the marks of a day, and the marks of several subjects, without cleared ones', async () => {
    const marks = [
      markInput(DSA),
      markInput(MATHS, { status: 'absent' }),
      markInput(LAB),
      markInput(DSA, { date: '2026-09-14' }),
    ];
    for (const mark of marks) await saveRow(db, 'attendance_marks', mark, clock);

    const day: string[][] = [];
    const theory: string[][] = [];
    const onError = vi.fn();
    const stops = [
      watchRows(
        db,
        'attendance_marks',
        'date',
        ['2026-09-15'],
        (rows) => day.push(rows.map((row) => row.subject_id).sort()),
        onError,
      ),
      watchRows(
        db,
        'attendance_marks',
        'subject_id',
        [DSA, MATHS],
        (rows) => theory.push(rows.map((row) => `${row.subject_id} ${row.date}`).sort()),
        onError,
      ),
    ];
    await vi.waitFor(() => {
      expect(day).toEqual([[DSA, MATHS, LAB]]);
      expect(theory).toEqual([[`${DSA} 2026-09-14`, `${DSA} 2026-09-15`, `${MATHS} 2026-09-15`]]);
    });

    await deleteRow(db, 'attendance_marks', markInput(DSA).id, clock);
    await vi.waitFor(() => {
      expect(day.at(-1)).toEqual([MATHS, LAB]);
      expect(theory.at(-1)).toEqual([`${DSA} 2026-09-14`, `${MATHS} 2026-09-15`]);
    });
    for (const stop of stops) stop();
    expect(onError).not.toHaveBeenCalled();
  });

  test('of no subjects, no marks', async () => {
    const listener = vi.fn();
    const stop = watchRows(db, 'attendance_marks', 'subject_id', [], listener, vi.fn());
    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalledWith([], false);
    });
    stop();
  });

  test('ATT-F-010 a cleared mark no longer counts in the percentage', async () => {
    const summaryOf = createSummaryMemo();
    const percents: (number | null)[] = [];
    const stop = watchRows(
      db,
      'attendance_marks',
      'subject_id',
      [DSA],
      (rows) => {
        percents.push(summaryOf(DSA, rows, { targetPercent: 75, lectureHours: null }).percent);
      },
      vi.fn(),
    );
    const absent = markInput(DSA, { date: '2026-09-14', status: 'absent' });
    await saveRow(db, 'attendance_marks', markInput(DSA), clock);
    await saveRow(db, 'attendance_marks', absent, clock);
    await vi.waitFor(() => {
      expect(percents.at(-1)).toBe(50);
    });
    await deleteRow(db, 'attendance_marks', absent.id, clock);
    await vi.waitFor(() => {
      expect(percents.at(-1)).toBe(100);
    });
    stop();
  });
});

describe('HOME-U-001 a screen knows whether what it lacks was ever fetched', () => {
  /** Follows the term's subjects on a new device: how many there are, and "pulled" once it has. */
  function newDevice() {
    const device = freshDatabase();
    const seen: [number, boolean][] = [];
    const onError = vi.fn();
    const stop = watchRows(
      device,
      'subjects',
      'term_id',
      [TERM],
      (rows, pulled) => seen.push([rows.length, pulled]),
      onError,
    );
    return { device, seen, onError, stop };
  }

  test('a first pull that finds none says so, and later ones say nothing more', async () => {
    const { device, seen, onError, stop } = newDevice();
    await vi.waitFor(() => {
      expect(seen).toEqual([[0, false]]);
    });
    const server = new FakeSyncServer(USER, clock);
    await pullChanges(device, server);
    await vi.waitFor(() => {
      expect(seen).toEqual([
        [0, false],
        [0, true],
      ]);
    });
    await pullChanges(device, server);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(seen).toHaveLength(2);
    stop();
    expect(onError).not.toHaveBeenCalled();
  });

  test('a first pull shows everything it brought at once: never none, and never a part', async () => {
    const { device, seen, stop } = newDevice();
    await vi.waitFor(() => {
      expect(seen).toHaveLength(1);
    });
    const server = new FakeSyncServer(USER, clock);
    // A page and one more.
    for (let i = 0; i <= PULL_PAGE_SIZE; i += 1) {
      server.writeAsServer('subjects', subjectInput({ term_id: TERM }));
    }
    await pullChanges(device, server);
    await vi.waitFor(
      () => {
        expect(seen).toHaveLength(2);
      },
      { timeout: 4_000 },
    );
    expect(seen).toEqual([
      [0, false],
      [PULL_PAGE_SIZE + 1, true],
    ]);
    stop();
  });

  test('a first pull of another tab that ends during a read never makes it "none"', async () => {
    const device = freshDatabase();
    await device.open();
    // The read waits at its question about a first pull until one has finished.
    let answer: () => void = () => undefined;
    const finished = new Promise<void>((resolve) => (answer = resolve));
    const get = device.meta.get.bind(device.meta);
    const asked = vi.spyOn(device.meta, 'get').mockImplementationOnce((async (key: string) => {
      await finished;
      return get(key);
    }) as unknown as typeof get);
    const listener = vi.fn();
    const row = subjectInput({ term_id: TERM });
    const stop = watchRows(device, 'subjects', 'term_id', [TERM], listener, vi.fn());
    await vi.waitFor(() => {
      expect(asked).toHaveBeenCalled();
    });
    // The other tab's news comes later than its rows, so they are written past Dexie here.
    const tab = device.backendDB().transaction(['subjects', 'meta'], 'readwrite');
    tab.objectStore('subjects').put(row);
    tab.objectStore('meta').put({ key: PULLED_KEY, value: 1 });
    await new Promise((resolve) => {
      tab.addEventListener('complete', resolve);
    });
    answer();
    await vi.waitFor(() => {
      expect(listener).toHaveBeenCalled();
    });
    expect(listener).toHaveBeenCalledExactlyOnceWith([row], true);
    stop();
  });

  test('a row that is not there says the same', async () => {
    const device = freshDatabase();
    const seen: [string | undefined, boolean][] = [];
    const id = subjectInput().id;
    const stop = watchRow(
      device,
      'subjects',
      id,
      (row, pulled) => seen.push([row?.name, pulled]),
      vi.fn(),
    );
    await vi.waitFor(() => {
      expect(seen).toEqual([[undefined, false]]);
    });
    await pullChanges(device, new FakeSyncServer(USER, clock));
    await vi.waitFor(() => {
      expect(seen.at(-1)).toEqual([undefined, true]);
    });
    stop();
  });
});
