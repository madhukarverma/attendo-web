import 'fake-indexeddb/auto';
import { userPreferencesDefaults, type HomeLayout } from '@attendo/db';
import { openSyncDatabase, type SyncDatabase } from '@attendo/sync';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// Spec 6.6, HOME-F-002: which cards Home has, and in what order, from the student's preferences on
// this device, with the real database.

vi.mock('../../../lib/sync/own-session', () => ({ holdsSession: () => true }));

const { watchHomeLayout } = await import('./home-layout');

const USER = '0194f3a2-7c1e-7d3b-9a4f-0000000000ab';
const OWN: HomeLayout = { order: ['focus', 'attendance'], hidden: ['focus'] };

let db: SyncDatabase;
let stop: () => void;

beforeEach(() => {
  db = openSyncDatabase(USER);
});
afterEach(async () => {
  stop();
  await db.delete();
});

const save = (home_layout: HomeLayout, deleted_at: string | null = null) =>
  db.user_preferences.put({
    ...userPreferencesDefaults(),
    home_layout,
    id: USER,
    user_id: USER,
    client_updated_at: '2026-09-15T03:30:00.000Z',
    deleted_at,
  });

it("6.6 HOME-F-002 follows the student's own layout, and the default until they have one", async () => {
  const seen: HomeLayout[] = [];
  const onError = vi.fn();
  stop = watchHomeLayout(USER, USER, (layout) => seen.push(layout), onError);
  const latest = (layout: HomeLayout) =>
    vi.waitFor(() => {
      expect(seen.at(-1)).toEqual(layout);
    });
  const byDefault = userPreferencesDefaults().home_layout;
  expect(byDefault.order[0]).toBe('attendance');
  await latest(byDefault);
  await save(OWN);
  await latest(OWN);
  await save(OWN, '2026-09-15T03:31:00.000Z');
  await latest(byDefault);
  expect(onError).not.toHaveBeenCalled();
});
