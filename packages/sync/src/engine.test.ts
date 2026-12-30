import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  browserEnvironment,
  createSyncEngine,
  PUSH_DELAY_MS,
  SYNC_INTERVAL_MS,
  type SyncEngine,
  type SyncSnapshot,
} from './engine';
import { saveRow } from './local-write';
import { MAX_ATTEMPTS } from './push';
import { FakeSyncServer } from './test-support/fake-server';
import {
  freshDatabase,
  movableClock,
  preferencesInput,
  subjectInput,
  USER,
} from './test-support/rows';
import { createRpcTransport, type PushOp, type RpcClient, type SyncTransport } from './transport';

const OTHER_USER = '0190d6a2-0000-7000-8000-0000000000b2';

type EventName = 'online' | 'focus' | 'visibilitychange';

function fakeEnvironment() {
  const listeners = new Map<EventName, Set<() => void>>();
  const environment = {
    online: true,
    visible: true,
    isOnline: () => environment.online,
    isVisible: () => environment.visible,
    on(event: EventName, listener: () => void) {
      const set = listeners.get(event) ?? new Set();
      set.add(listener);
      listeners.set(event, set);
      return () => {
        set.delete(listener);
      };
    },
    emit(event: EventName) {
      for (const listener of listeners.get(event) ?? []) listener();
    },
    listenerCount: () => [...listeners.values()].reduce((sum, set) => sum + set.size, 0),
  };
  return environment;
}

/** The RPCs over the fake server. One change it can't read has it refuse the whole call. */
function rpcOf(server: FakeSyncServer, isUnreadable = (_op: PushOp) => false): RpcClient {
  return {
    async rpc(fn, args) {
      if (fn === 'sync_pull') {
        const { rows, maxSeq } = await server.pull(Number(args.p_since_seq), 500);
        return { data: { rows, max_seq: maxSeq }, error: null };
      }
      const ops = args.ops as PushOp[];
      const error = { code: '22P05', message: 'unsupported Unicode escape sequence' };
      if (ops.some(isUnreadable)) return { data: null, error };
      return { data: await server.push(ops), error: null };
    },
  };
}

function setup(transport?: SyncTransport) {
  const clock = movableClock();
  const db = freshDatabase();
  const server = new FakeSyncServer(USER, clock);
  const environment = fakeEnvironment();
  const engine = createSyncEngine({ db, transport: transport ?? server, clock, environment });
  return { clock, db, server, environment, engine };
}

beforeEach(() => {
  // IndexedDB (fake-indexeddb) and Dexie run on setImmediate and microtasks, which stay real.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('4.4.7 when sync runs', () => {
  test('start() syncs at once: after sign-in, a full pull from 0', async () => {
    const { server, engine, db, clock } = setup();
    server.writeAsServer('subjects', subjectInput({}, clock));
    engine.start();
    await engine.idle();
    expect(server.pullCalls).toEqual([{ sinceSeq: 0, limit: 500 }]);
    expect(await db.subjects.count()).toBe(1);
    engine.stop();
  });

  test('start() also pushes what still waits from before', async () => {
    const { server, engine, db, clock } = setup();
    const { id } = await saveRow(db, 'subjects', subjectInput({}, clock), clock);
    engine.start();
    await engine.idle();
    expect(server.row('subjects', id)).toBeDefined();
    expect(await db.outbox.count()).toBe(0);
    expect(server.pullCalls).toHaveLength(1);
    engine.stop();
  });

  test('4.4.4 a local write is pushed 2 seconds later, once for a burst of writes', async () => {
    const { server, engine, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS - 500);
    await engine.save('subjects', subjectInput({}, clock));
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS - 1);
    expect(server.pushCalls).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(1);
    await engine.idle();
    expect(server.pushCalls.map((ops) => ops.length)).toEqual([2]);
    // A push after a write doesn't pull.
    expect(server.pullCalls).toHaveLength(0);
  });

  test("4.4.4 a screen's changes are reported at once and pushed 2 seconds after the last", async () => {
    const { server, engine, db, clock } = setup();
    const seen: string[] = [];
    engine.subscribe(({ chip }) => seen.push(chip.state));
    for (let change = 1; change <= 10; change += 1) {
      await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS - 1);
      // Written beside this engine, as every screen does.
      await saveRow(db, 'subjects', subjectInput({}, clock), clock);
      await engine.changed();
      expect(seen).toHaveLength(change);
    }
    expect(new Set(seen)).toEqual(new Set(['saving']));
    expect(server.pushCalls).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS);
    await engine.idle();
    expect(server.pushCalls.map((ops) => ops.length)).toEqual([10]);
    expect(server.pullCalls).toHaveLength(0);
  });

  test('4.4.4 a change still waiting is pushed as soon as the tab is hidden', async () => {
    const { server, engine, environment, clock } = setup();
    engine.start();
    await engine.idle();
    await engine.save('subjects', subjectInput({}, clock));
    environment.visible = false;
    environment.emit('visibilitychange');
    await engine.idle();
    expect(server.pushCalls).toHaveLength(1);
    // Hiding the tab with nothing waiting asks the server for nothing.
    environment.emit('visibilitychange');
    await engine.idle();
    expect(server.pushCalls).toHaveLength(1);
    expect(server.pullCalls).toHaveLength(1);
    engine.stop();
  });

  test('the online event, window focus and the tab becoming visible each sync', async () => {
    const { server, engine, environment } = setup();
    engine.start();
    await engine.idle();

    environment.emit('online');
    await engine.idle();
    environment.emit('focus');
    await engine.idle();
    environment.visible = false;
    environment.emit('visibilitychange');
    await engine.idle();
    environment.visible = true;
    environment.emit('visibilitychange');
    await engine.idle();

    expect(server.pullCalls).toHaveLength(4);
    engine.stop();
  });

  test('every 60 seconds while the tab is visible and the device is online', async () => {
    const { server, engine, environment } = setup();
    engine.start();
    await engine.idle();

    await vi.advanceTimersByTimeAsync(SYNC_INTERVAL_MS);
    await engine.idle();
    expect(server.pullCalls).toHaveLength(2);

    environment.visible = false;
    await vi.advanceTimersByTimeAsync(SYNC_INTERVAL_MS);
    environment.visible = true;
    environment.online = false;
    await vi.advanceTimersByTimeAsync(SYNC_INTERVAL_MS);
    environment.emit('focus');
    await engine.idle();
    expect(server.pullCalls).toHaveLength(2);
    engine.stop();
  });

  test('stop() removes every trigger and cancels a waiting push', async () => {
    const { server, engine, environment, clock } = setup();
    engine.start();
    await engine.idle();
    await engine.save('subjects', subjectInput({}, clock));
    engine.stop();
    expect(environment.listenerCount()).toBe(0);
    await engine.changed();

    await vi.advanceTimersByTimeAsync(SYNC_INTERVAL_MS * 2);
    // The first run found an empty outbox, so nothing was ever pushed, and nothing pulls again.
    expect(server.pushCalls).toHaveLength(0);
    expect(server.pullCalls).toHaveLength(1);
  });

  test('after stop() runs are skipped and writes refused, until start()', async () => {
    const { server, engine, clock } = setup();
    engine.stop();
    await engine.sync();
    expect(server.pullCalls).toHaveLength(0);
    await expect(engine.save('subjects', subjectInput({}, clock))).rejects.toThrow('stopped');
    await expect(engine.remove('subjects', subjectInput({}, clock).id)).rejects.toThrow('stopped');

    engine.start();
    await engine.idle();
    expect(server.pullCalls).toHaveLength(1);
    engine.stop();
  });

  test('a run going when stop() is called pushes but skips its pull, and nothing runs after it', async () => {
    const { server, engine, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    const first = engine.sync();
    void engine.sync();
    engine.stop();
    await first;
    await engine.idle();
    expect(server.pushCalls).toHaveLength(1);
    expect(server.pullCalls).toHaveLength(0);
  });

  test('one run at a time: a request during a run makes one more run afterwards', async () => {
    const { server, engine, clock } = setup();
    await engine.save('subjects', subjectInput({}, clock));
    const first = engine.sync();
    void engine.sync();
    void engine.sync();
    await first;
    await engine.idle();
    expect(server.pushCalls).toHaveLength(1);
    expect(server.pullCalls).toHaveLength(2);
  });

  test('remove() soft-deletes, schedules a push, and ignores a row the device lacks', async () => {
    const { server, engine, clock } = setup();
    const saved = await engine.save('subjects', subjectInput({}, clock));
    expect(await engine.remove('subjects', saved.id)).toMatchObject({ id: saved.id });
    expect(await engine.remove('subjects', subjectInput({}, clock).id)).toBeNull();
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS);
    await engine.idle();
    expect(server.pushCalls[0]?.map((op) => op.op)).toEqual(['upsert', 'delete']);
    expect(server.row('subjects', saved.id)?.deleted_at).not.toBeNull();
  });
});

describe('4.4.8 the sync chip and errors', () => {
  test('Saved, then Saving after a write, then Saved once pushed', async () => {
    const { engine, clock } = setup();
    const seen: SyncSnapshot['chip']['state'][] = [];
    const unsubscribe = engine.subscribe((snapshot) => seen.push(snapshot.chip.state));
    expect((await engine.snapshot()).chip).toEqual({ state: 'saved' });

    await engine.save('user_preferences', preferencesInput({ theme: 'dark' }));
    expect((await engine.snapshot()).chip).toEqual({ state: 'saving' });
    await vi.advanceTimersByTimeAsync(PUSH_DELAY_MS);
    await engine.idle();

    expect(await engine.snapshot()).toEqual({
      chip: { state: 'saved' },
      pending: 0,
      dead: 0,
      lastError: null,
    });
    expect(seen.at(-1)).toBe('saved');
    expect(seen).toContain('saving');
    unsubscribe();
    await engine.save('subjects', subjectInput({}, clock));
    expect(seen.at(-1)).toBe('saved');
  });

  test('Saving only while a push is in flight: a pull with nothing waiting stays Saved', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const during: string[] = [];
    const watching: { engine?: SyncEngine } = {};
    const watched: SyncTransport = {
      async push(ops) {
        if (watching.engine) during.push(`push ${(await watching.engine.snapshot()).chip.state}`);
        return server.push(ops);
      },
      async pull(sinceSeq, limit) {
        if (watching.engine) during.push(`pull ${(await watching.engine.snapshot()).chip.state}`);
        return server.pull(sinceSeq, limit);
      },
    };
    const { engine } = setup(watched);
    watching.engine = engine;

    await engine.sync();
    await engine.save('subjects', subjectInput({}, clock));
    await engine.sync();
    expect(during).toEqual(['pull saved', 'push saving', 'pull saved']);
  });

  test('subscribers see Saved as soon as the push ends, before the pull', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const seen: string[] = [];
    const watched: SyncTransport = {
      push: (ops) => server.push(ops),
      pull(sinceSeq, limit) {
        seen.push('pull');
        return server.pull(sinceSeq, limit);
      },
    };
    const { engine } = setup(watched);
    engine.subscribe((snapshot) => seen.push(snapshot.chip.state));

    await engine.save('subjects', subjectInput({}, clock));
    await engine.sync();
    expect(seen).toEqual(['saving', 'saving', 'saved', 'pull', 'saved']);
  });

  test('offline with pending changes, the chip says they are saved on this device', async () => {
    const { engine, environment, clock, server } = setup();
    environment.online = false;
    server.failWith = 'SYNC-201';
    await engine.save('subjects', subjectInput({}, clock));
    await engine.sync();

    expect(await engine.snapshot()).toMatchObject({
      chip: { state: 'offline' },
      pending: 1,
      lastError: 'SYNC-201',
    });
  });

  test('4.4.8 the same when the server is out of reach, until something gets through', async () => {
    const { engine, clock, server } = setup();
    server.failWith = 'SYNC-201';
    await engine.save('subjects', subjectInput({}, clock));
    expect((await engine.snapshot()).chip).toEqual({ state: 'saving' });
    await engine.sync();
    expect((await engine.snapshot()).chip).toEqual({ state: 'offline' });

    server.failWith = null;
    const seen: string[] = [];
    engine.subscribe(({ chip }) => seen.push(chip.state));
    await engine.sync();
    expect(seen).toEqual(['offline', 'saved', 'saved']);
  });

  test('4.4.8 a push that worked is an answer: what was written meanwhile is being saved', async () => {
    const { engine, clock, server } = setup();
    server.failWith = 'SYNC-201';
    await engine.save('subjects', subjectInput({}, clock));
    await engine.sync();
    server.failWith = null;
    const push = server.push.bind(server);
    vi.spyOn(server, 'push').mockImplementationOnce(async (ops) => {
      await engine.save('user_preferences', preferencesInput({ theme: 'dark' }));
      return push(ops);
    });
    const seen: string[] = [];
    engine.subscribe(({ chip }) => seen.push(chip.state));
    await engine.sync();
    expect(seen).toEqual(['offline', 'offline', 'saving', 'saving']);
  });

  test('SYNC-202 when the session has expired, cleared by the next good run', async () => {
    const { engine, server } = setup();
    server.failWith = 'SYNC-202';
    await engine.sync();
    expect((await engine.snapshot()).lastError).toBe('SYNC-202');

    // With nothing to push there is nothing the server could answer, so the failure stands.
    server.failWith = null;
    await engine.push();
    expect((await engine.snapshot()).lastError).toBe('SYNC-202');
    await engine.sync();
    expect((await engine.snapshot()).lastError).toBeNull();
  });

  test('4.4.9 while another student is signed in, changes wait here and nothing of theirs comes', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    let signedIn = OTHER_USER;
    const transport = createRpcTransport(rpcOf(server), {
      userId: USER,
      sessionUserId: () => signedIn,
    });
    const { db, engine } = setup(transport);
    server.writeAsServer('subjects', subjectInput({}, clock), OTHER_USER);
    const saved = await engine.save('subjects', subjectInput({}, clock));
    await engine.sync();
    expect(server.pushCalls).toHaveLength(0);
    expect(server.pullCalls).toHaveLength(0);
    expect(await engine.snapshot()).toMatchObject({ pending: 1, dead: 0, lastError: 'SYNC-202' });

    signedIn = USER;
    await engine.sync();
    expect(server.row('subjects', saved.id)).toBeDefined();
    expect(await db.subjects.toArray()).toEqual([expect.objectContaining({ id: saved.id })]);
    expect(await engine.snapshot()).toMatchObject({ pending: 0, lastError: null });
  });

  test('4.4.5 a change the server cannot read stops no other one, and ends as SYNC-204', async () => {
    const clock = movableClock();
    const server = new FakeSyncServer(USER, clock);
    const isUnreadable = ({ row }: PushOp) => 'name' in row && row.name === 'Unreadable';
    const session = { userId: USER, sessionUserId: () => USER };
    const { engine } = setup(createRpcTransport(rpcOf(server, isUnreadable), session));
    await engine.save('subjects', subjectInput({ name: 'Unreadable' }, clock));
    const later = await engine.save('subjects', subjectInput({}, clock));

    await engine.sync();
    expect(server.row('subjects', later.id)).toBeDefined();
    expect(await engine.snapshot()).toMatchObject({ pending: 1, dead: 0, lastError: null });
    for (let attempt = 2; attempt <= MAX_ATTEMPTS; attempt += 1) await engine.sync();
    expect(await engine.snapshot()).toMatchObject({ pending: 0, dead: 1, lastError: null });
  });

  test('a bug in the transport is not swallowed', async () => {
    const broken: SyncTransport = {
      push: () => Promise.reject(new Error('bug')),
      pull: () => Promise.reject(new Error('bug')),
    };
    const { engine } = setup(broken);
    await expect(engine.sync()).rejects.toThrow('bug');
  });
});

describe('4.4.7 the browser environment', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test('reads navigator.onLine and visibilityState, and wires window and document events', () => {
    const windowTarget = new EventTarget();
    const documentTarget = Object.assign(new EventTarget(), { visibilityState: 'hidden' });
    vi.stubGlobal('window', windowTarget);
    vi.stubGlobal('document', documentTarget);
    vi.stubGlobal('navigator', { onLine: false });

    const environment = browserEnvironment();
    expect(environment.isOnline()).toBe(false);
    expect(environment.isVisible()).toBe(false);

    const seen: string[] = [];
    const offFocus = environment.on('focus', () => seen.push('focus'));
    const offOnline = environment.on('online', () => seen.push('online'));
    const offVisible = environment.on('visibilitychange', () => seen.push('visibility'));
    windowTarget.dispatchEvent(new Event('focus'));
    windowTarget.dispatchEvent(new Event('online'));
    documentTarget.dispatchEvent(new Event('visibilitychange'));
    // visibilitychange fires on document, not window.
    windowTarget.dispatchEvent(new Event('visibilitychange'));
    offFocus();
    offOnline();
    offVisible();
    windowTarget.dispatchEvent(new Event('focus'));
    documentTarget.dispatchEvent(new Event('visibilitychange'));

    expect(seen).toEqual(['focus', 'online', 'visibility']);
  });
});
