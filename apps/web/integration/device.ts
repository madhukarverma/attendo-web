import { attendanceMarkId, newId, systemClock, type Clock } from '@attendo/core';
import type { Database } from '@attendo/db';
import {
  createRpcTransport,
  createSyncEngine,
  SyncDatabase,
  type RowInput,
  type SyncEngine,
  type SyncTransport,
} from '@attendo/sync';
import { createClient } from '@supabase/supabase-js';
import { expect } from 'vitest';
import { publicEnv } from '../src/lib/public-env';
import type { Student } from './student';

// One of a student's devices: a device database and a sync engine of its own, signed in to the real
// server on its own. What a page does with them in a browser is page.test.ts's.

/** What happens to a request on its way: sent as it is, unless a test says otherwise. */
type Network = typeof fetch;

export interface Device {
  userId: string;
  db: SyncDatabase;
  engine: SyncEngine;
  /** What the engine talks to the server through. */
  transport: SyncTransport;
  supabase: ReturnType<typeof connect>;
  /** Replaces the network until the next call; without an argument all is well again. */
  network(next?: Network): void;
}

/** A Supabase client of no browser, with nobody signed in. */
export function connect(network: Network = fetch) {
  return createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: network } },
  );
}

/** No connection. */
export const offline: Network = () => Promise.reject(new TypeError('Failed to fetch'));

/** The server gets the request and does what it asks, but its answer never arrives. */
export const answerLost: Network = async (...request) => {
  await fetch(...request);
  throw new TypeError('Failed to fetch');
};

let last = 0;

/**
 * The time, later at every look. A test's saves can fall into one millisecond, on two devices too,
 * and then neither is the later one (4.4.5).
 */
const oneByOne: Clock = {
  now() {
    last = Math.max(last + 1, systemClock.now().getTime());
    return new Date(last);
  },
};

/** Signs the student in on a new device with this clock. Nothing syncs until a test says so. */
export async function openDevice(
  { email, password }: Student,
  clock: Clock = oneByOne,
): Promise<Device> {
  let network: Network = fetch;
  const supabase = connect((...request) => network(...request));
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  const userId = data.user.id;
  const db = new SyncDatabase(`device-${crypto.randomUUID()}`);
  const transport = createRpcTransport(supabase, { userId, sessionUserId: () => userId });
  const engine = createSyncEngine({
    db,
    transport,
    clock,
    environment: { isOnline: () => true, isVisible: () => true, on: () => () => undefined },
  });
  return {
    userId,
    db,
    engine,
    transport,
    supabase,
    network(next = fetch) {
      network = next;
    },
  };
}

/** Syncs, and makes sure that the server took everything: a sync that fails says so to nobody. */
export async function syncAll({ engine }: Pick<Device, 'engine'>): Promise<void> {
  await engine.sync();
  expect(await engine.snapshot()).toMatchObject({ pending: 0, dead: 0, lastError: null });
}

/** A new subject of this device's student. */
export function subject(
  { userId }: Pick<Device, 'userId'>,
  name: string,
  overrides: Partial<RowInput<'subjects'>> = {},
): RowInput<'subjects'> {
  return {
    id: newId(),
    user_id: userId,
    term_id: null,
    course_id: null,
    name,
    code: null,
    type: 'theory',
    target_percent: 75,
    lecture_hours: null,
    credits: null,
    color_index: 0,
    archived_at: null,
    deleted_at: null,
    ...overrides,
  };
}

/** A mark of this device's student: present, unless the overrides say otherwise. */
export function mark(
  { userId }: Pick<Device, 'userId'>,
  subjectId: string,
  date: string,
  overrides: Partial<Pick<RowInput<'attendance_marks'>, 'status' | 'sessions'>> = {},
): RowInput<'attendance_marks'> {
  return {
    id: attendanceMarkId(userId, subjectId, date),
    user_id: userId,
    subject_id: subjectId,
    date,
    status: 'present',
    sessions: 1,
    deleted_at: null,
    ...overrides,
  };
}

/** A class of this device's student: Mondays from 9 to 10, unless the overrides say otherwise. */
export function slot(
  { userId }: Pick<Device, 'userId'>,
  subjectId: string,
  overrides: Partial<RowInput<'timetable_slots'>> = {},
): RowInput<'timetable_slots'> {
  return {
    id: newId(),
    user_id: userId,
    subject_id: subjectId,
    weekday: 1,
    starts_at: '09:00',
    ends_at: '10:00',
    room: null,
    deleted_at: null,
    ...overrides,
  };
}

/** An event of this device's student: a quiz on 2 Nov 2026, unless the overrides say otherwise. */
export function event(
  { userId }: Pick<Device, 'userId'>,
  overrides: Partial<RowInput<'personal_events'>> = {},
): RowInput<'personal_events'> {
  return {
    id: newId(),
    user_id: userId,
    starts_on: '2026-11-02',
    ends_on: '2026-11-02',
    kind: 'exam',
    title: 'Quiz',
    note: null,
    deleted_at: null,
    ...overrides,
  };
}
