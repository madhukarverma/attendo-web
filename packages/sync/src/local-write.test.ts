import { fixedClock } from '@attendo/core';
import { afterEach, describe, expect, test } from 'vitest';
import { deleteRow, saveRow } from './local-write';
import { freshDatabase, preferencesInput, subjectInput, USER } from './test-support/rows';

const clock = fixedClock('2026-09-15T09:00:00+05:30');
const db = freshDatabase();

afterEach(async () => {
  await db.subjects.clear();
  await db.user_preferences.clear();
  await db.outbox.clear();
});

describe('4.4.4 local write', () => {
  test('validates, stamps client_updated_at from the clock, stores the row and queues an upsert', async () => {
    const input = subjectInput();
    const saved = await saveRow(db, 'subjects', input, clock);

    expect(saved).toEqual({ ...input, client_updated_at: '2026-09-15T03:30:00.000Z' });
    expect(await db.subjects.get(input.id)).toEqual(saved);
    const [entry] = await db.outbox.toArray();
    expect(entry).toMatchObject({
      table: 'subjects',
      rowId: input.id,
      op: 'upsert',
      row: saved,
      createdAt: '2026-09-15T03:30:00.000Z',
      attempts: 0,
    });
    // 4.4.3: op IDs are UUID v7 from packages/core.
    expect(entry?.opId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  test('SEC-S-007 refuses a row the database would refuse, and writes nothing', async () => {
    await expect(
      saveRow(db, 'subjects', subjectInput({ name: 'x'.repeat(81) }), clock),
    ).rejects.toThrow();
    await expect(
      saveRow(db, 'user_preferences', preferencesInput({ theme: 'neon' as 'dark' }), clock),
    ).rejects.toThrow();
    expect(await db.subjects.count()).toBe(0);
    expect(await db.outbox.count()).toBe(0);
  });

  test('saves preferences keyed by the user (4.4.3)', async () => {
    const saved = await saveRow(db, 'user_preferences', preferencesInput({ theme: 'dark' }), clock);
    expect(saved.id).toBe(USER);
    expect((await db.user_preferences.get(USER))?.theme).toBe('dark');
  });

  test('4.4.2 a delete is soft: the row stays with deleted_at, and a delete is queued', async () => {
    const input = subjectInput();
    await saveRow(db, 'subjects', input, clock);
    const later = fixedClock('2026-09-15T10:00:00+05:30');
    const deleted = await deleteRow(db, 'subjects', input.id, later);

    expect(deleted?.deleted_at).toBe('2026-09-15T04:30:00.000Z');
    expect(deleted?.client_updated_at).toBe('2026-09-15T04:30:00.000Z');
    expect((await db.subjects.get(input.id))?.deleted_at).toBe('2026-09-15T04:30:00.000Z');
    const entries = await db.outbox.orderBy('seq').toArray();
    expect(entries.map((entry) => entry.op)).toEqual(['upsert', 'delete']);
  });

  test('keeps the columns only the server sets when a screen leaves them out', async () => {
    const input = subjectInput();
    await db.subjects.put({
      ...input,
      client_updated_at: '2026-09-15T03:00:00Z',
      sync_seq: 12,
      updated_at: '2026-09-15T03:00:01Z',
      created_at: '2026-09-14T03:00:00Z',
    });
    const saved = await saveRow(db, 'subjects', { ...input, name: 'Renamed' }, clock);

    expect(saved).toMatchObject({
      name: 'Renamed',
      sync_seq: 12,
      updated_at: '2026-09-15T03:00:01Z',
      created_at: '2026-09-14T03:00:00Z',
    });
    expect((await db.outbox.toArray())[0]?.row).toMatchObject({ sync_seq: 12 });
  });

  test('a stored column that only a newer release knows is left out, and an invented one refused', async () => {
    // 15.7: a rollback brings this version back to rows that a newer one stored.
    const input = subjectInput();
    const stored = { ...input, client_updated_at: '2026-09-15T03:00:00Z', room: 'Lab 2' };
    await db.subjects.put(stored);
    const saved = await saveRow(db, 'subjects', { ...stored, name: 'Renamed' }, clock);
    expect(saved).toEqual({
      ...input,
      name: 'Renamed',
      client_updated_at: '2026-09-15T03:30:00.000Z',
    });
    expect((await db.outbox.toArray())[0]?.row).toEqual(saved);

    await db.subjects.put(stored);
    expect(await deleteRow(db, 'subjects', input.id, clock)).not.toHaveProperty('room');

    const invented = { ...subjectInput(), room: 'Lab 2' };
    await expect(saveRow(db, 'subjects', invented, clock)).rejects.toThrow('room');
  });

  test('deleting a row the device does not have does nothing', async () => {
    expect(await deleteRow(db, 'subjects', subjectInput().id, clock)).toBeNull();
    expect(await db.outbox.count()).toBe(0);
  });
});
