import 'fake-indexeddb/auto';
import { openSyncDatabase, SHARED_COPY_DELAY_MS, SyncDatabase } from '@attendo/sync';
import { MutationObserver, onlineManager, QueryClient } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Shared data on this device (spec 4.6, ADR-0008), with the real database and persist client: a
// page fills its queries from the copy the last one left.

const session = vi.hoisted(() => ({ theirs: true }));
vi.mock('./own-session', () => ({ holdsSession: () => session.theirs }));

const { keepSharedData } = await import('./shared-data');
const USER = '0194f3a2-7c1e-7d3b-9a4f-2b6c8d0e1f20';
const DAY_MS = 24 * 60 * 60 * 1000;

const onError = vi.fn();
const stops: (() => void)[] = [];

beforeEach(() => {
  // IndexedDB runs on setImmediate, which stays real.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
});
afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  onlineManager.setOnline(true);
  session.theirs = true;
  vi.useRealTimers();
  vi.clearAllMocks();
  await openSyncDatabase(USER).delete();
});

/** A page of the app: its queries, once the device's copy has been read. */
async function openPage(): Promise<{ client: QueryClient; close: () => void }> {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  const onRestored = vi.fn();
  const close = keepSharedData(USER, client, { onRestored, onError });
  stops.push(close);
  await vi.waitFor(() => {
    expect(onRestored).toHaveBeenCalledTimes(1);
  });
  return { client, close };
}

/** The second after which the copy is written (packages/sync's shared-copy.ts). */
async function copyWritten(): Promise<void> {
  vi.advanceTimersByTime(SHARED_COPY_DELAY_MS);
  const db = openSyncDatabase(USER);
  await vi.waitFor(async () => {
    expect(await db.shared.count()).toBe(1);
  });
  db.close();
}

/** The copy that a page has kept, with something else in it by the time the next page opens. */
async function changedCopy(change: object): Promise<void> {
  const page = await openPage();
  page.client.setQueryData(['term'], 'Semester I');
  await copyWritten();
  page.close();
  const db = openSyncDatabase(USER);
  await db.shared.toCollection().modify((entry) => {
    Object.assign(entry.value as object, change);
  });
  db.close();
}

async function expectNoCopy(): Promise<void> {
  const db = openSyncDatabase(USER);
  expect(await db.shared.count()).toBe(0);
  db.close();
}

describe('PERF-N-008 shared data on this device', () => {
  it('comes back a week later without a connection, and is known to be a week old', async () => {
    const monday = await openPage();
    const at = Date.now();
    monday.client.setQueryData(['term'], { label: 'Semester I' });
    await copyWritten();
    monday.close();

    vi.setSystemTime(at + 7 * DAY_MS);
    onlineManager.setOnline(false);
    const { client } = await openPage();
    expect(client.getQueryData(['term'])).toEqual({ label: 'Semester I' });
    expect(client.getQueryState(['term'])?.dataUpdatedAt).toBe(at);
    expect(onError).not.toHaveBeenCalled();
  });

  it('keeps what a query held before a refresh that failed', async () => {
    const page = await openPage();
    page.client.setQueryData(['term'], 'Semester I');
    const queryFn = () => Promise.reject(new Error('no connection'));
    const refresh = page.client.query({ queryKey: ['term'], queryFn, retry: false });
    await expect(refresh).rejects.toThrow('no connection');
    expect(page.client.getQueryState(['term'])?.status).toBe('error');
    await copyWritten();
    page.close();
    expect((await openPage()).client.getQueryData(['term'])).toBe('Semester I');
  });

  it('keeps no query without data, and no write that waits for a connection', async () => {
    const page = await openPage();
    page.client.setQueryData(['term'], 'Semester I');
    onlineManager.setOnline(false);
    const mutationFn = vi.fn(() => Promise.resolve());
    void new MutationObserver(page.client, { mutationFn }).mutate();
    void page.client.query({ queryKey: ['rules'], queryFn: mutationFn });
    expect(page.client.getQueryCache().getAll()).toHaveLength(2);
    await copyWritten();
    page.close();
    const { client } = await openPage();
    expect(client.getQueryCache().getAll()).toHaveLength(1);
    expect(client.getMutationCache().getAll()).toHaveLength(0);
  });

  it('4.4.9 is gone once the student has signed out', async () => {
    const page = await openPage();
    page.client.setQueryData(['term'], 'Semester I');
    await copyWritten();
    page.close();
    await openSyncDatabase(USER).delete();
    expect((await openPage()).client.getQueryCache().getAll()).toEqual([]);
  });

  it('4.4.9 once stopped, writes nothing more, and no longer listens', async () => {
    const page = await openPage();
    page.client.setQueryData(['term'], 'Semester I');
    await copyWritten();
    page.client.setQueryData(['term'], 'Semester II');
    page.close();
    expect(vi.getTimerCount()).toBe(0);
    expect(page.client.getQueryCache().hasListeners()).toBe(false);
    expect((await openPage()).client.getQueryData(['term'])).toBe('Semester I');
  });

  it('4.4.9 takes nothing in once another student has signed in', async () => {
    const page = await openPage();
    page.client.setQueryData(['term'], 'Semester I');
    await copyWritten();
    session.theirs = false;
    page.client.setQueryData(['term'], "another student's");
    expect(vi.getTimerCount()).toBe(0);
    page.close();
    session.theirs = true;
    expect((await openPage()).client.getQueryData(['term'])).toBe('Semester I');
  });

  it('throws a copy of another shape away', async () => {
    // Not the one that the library takes by itself, for a page that names no shape.
    await changedCopy({ buster: '' });
    expect((await openPage()).client.getQueryData(['term'])).toBeUndefined();
    await expectNoCopy();
  });
});

describe('PERF-N-008 a copy that cannot be read', () => {
  it('is reported, and the queries ask the server', async () => {
    // The persist client says so on the console too, but not in a production build.
    const quiet = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    for (const spy of quiet) spy.mockImplementation(() => undefined);
    await changedCopy({ clientState: { queries: [{}] } });
    const { client } = await openPage();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(client.getQueryCache().getAll()).toEqual([]);
    await expectNoCopy();
    for (const spy of quiet) spy.mockRestore();
  });

  it("is reported when the device's database can't even be opened", async () => {
    const error = new Error('Internal error opening backing store');
    const open = vi.spyOn(SyncDatabase.prototype, 'open').mockRejectedValueOnce(error);
    await openPage();
    expect(onError).toHaveBeenCalledExactlyOnceWith(error);
    open.mockRestore();
  });

  it('4.4.9 says nothing when the page was stopped meanwhile', async () => {
    // One to throw away, which the closed database refuses.
    await changedCopy({ buster: '' });
    const onRestored = vi.fn();
    const quiet = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')];
    for (const spy of quiet) spy.mockImplementation(() => undefined);
    const open = vi.spyOn(SyncDatabase.prototype, 'open');
    const stop = keepSharedData(USER, new QueryClient(), { onRestored, onError });
    // The database is open, and the copy is being read.
    await open.mock.results[0]?.value;
    stop();
    open.mockRestore();
    await openPage();
    expect(onRestored).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    for (const spy of quiet) spy.mockRestore();
  });
});
