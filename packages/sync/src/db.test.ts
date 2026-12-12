import { Dexie } from 'dexie';
import { describe, expect, test } from 'vitest';
import { databaseName, openSyncDatabase } from './db';
import { retryDeadEntries } from './outbox';
import { isSyncTable, SYNC_TABLES } from './tables';
import { movableClock, subjectInput } from './test-support/rows';
import { saveRow } from './local-write';

describe('4.4.1 the device database', () => {
  test('one database per user, named by the lowercased user ID (4.4.9 clears exactly it)', () => {
    expect(databaseName('0190D6A2-0000-7000-8000-0000000000A1')).toBe(
      'attendo-sync-0190d6a2-0000-7000-8000-0000000000a1',
    );
    const db = openSyncDatabase('0190d6a2-0000-7000-8000-0000000000b1');
    expect(db.name).toBe('attendo-sync-0190d6a2-0000-7000-8000-0000000000b1');
    expect(db.tables.map((table) => table.name).sort()).toEqual([
      'meta',
      'outbox',
      'outbox_dead',
      'subjects',
      'user_preferences',
    ]);
  });

  test('the synced tables this version knows', () => {
    expect(SYNC_TABLES).toEqual(['subjects', 'user_preferences']);
    expect(isSyncTable('subjects')).toBe(true);
    expect(isSyncTable('attendance_marks')).toBe(false);
  });

  test('SYNC-204 Retry puts dead entries back in the outbox, in their order, with a fresh count', async () => {
    const clock = movableClock();
    const db = openSyncDatabase('0190d6a2-0000-7000-8000-0000000000c1');
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    const entries = await db.outbox.orderBy('seq').toArray();
    await db.outbox.clear();
    for (const entry of entries) {
      if (entry.seq === undefined) continue;
      await db.outbox_dead.add({
        ...entry,
        seq: entry.seq,
        attempts: 5,
        code: 'SYNC-203',
        failedAt: clock.now().toISOString(),
      });
    }

    expect(await retryDeadEntries(db)).toBe(2);
    expect(await db.outbox_dead.count()).toBe(0);
    const back = await db.outbox.orderBy('seq').toArray();
    expect(back.map((entry) => entry.opId)).toEqual(entries.map((entry) => entry.opId));
    expect(back.every((entry) => entry.attempts === 0 && entry.code === undefined)).toBe(true);
    db.close();
    await Dexie.delete(db.name);
  });
});
