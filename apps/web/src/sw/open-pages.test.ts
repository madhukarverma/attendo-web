import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../test/later';
import { askToSync, compare, look } from './open-pages';

// 4.8, 4.4.7: what the service worker and the Attendo pages that are open tell each other.

/** The browser's tabs, the one looked at last first; those that this worker answers, or all. */
function tabs(answered: readonly string[], others: readonly string[] = []) {
  const page = (path: string) => ({
    id: `the page ${path}`,
    url: `https://a.test${path}`,
    postMessage: vi.fn(),
  });
  const pages = answered.map(page);
  const more = others.map(page);
  const matchAll = vi.fn(({ includeUncontrolled }: ClientQueryOptions = {}) =>
    Promise.resolve(includeUncontrolled === true ? [...pages, ...more] : pages),
  );
  return { pages, clients: { matchAll } as unknown as Clients };
}

describe('4.8 a page asks whether it is of the release that waits', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const release = { name: 'r2', files: new Set(['/main.js', '/main.css', '/newer.js']) };

  /** The first of these tabs asks for these files. */
  function ask(open: ReturnType<typeof tabs>, files = ['/main.js', '/main.css']) {
    const port = { postMessage: vi.fn<(same: boolean) => void>() };
    const worker = { clients: open.clients, skipWaiting: vi.fn(() => Promise.resolve()) };
    const event = { ports: [port], source: open.pages[0] ?? null };
    void compare(files, release, event as unknown as ExtendableMessageEvent, worker);
    return { answers: port.postMessage.mock.calls.flat(), skipWaiting: worker.skipWaiting };
  }
  const aSecond = () => vi.advanceTimersByTimeAsync(1000);

  it('4.8 it is told at once, and alone it gets the new version', async () => {
    const { answers, skipWaiting } = ask(tabs(['/app']));
    expect(answers).toEqual([true]);
    await aSecond();
    expect(skipWaiting).toHaveBeenCalledTimes(1);
  });

  it('4.8 one of an older release is told so, and nothing changes under it', async () => {
    const { answers, skipWaiting } = ask(tabs(['/app']), ['/main.js', '/older.css']);
    expect(answers).toEqual([false]);
    await aSecond();
    expect(skipWaiting).not.toHaveBeenCalled();
  });

  it('4.8 another page that is open may be of an older release, whichever worker answers it', async () => {
    const more = [ask(tabs(['/app', '/app/classes'])), ask(tabs(['/app'], ['/about']))];
    await aSecond();
    for (const { skipWaiting } of more) expect(skipWaiting).not.toHaveBeenCalled();
  });

  it('4.8 the page before it still counts as it goes, so the worker looks a second later', async () => {
    const open = tabs(['/app', '/app/classes']);
    const { skipWaiting } = ask(open);
    await vi.advanceTimersByTimeAsync(999);
    open.pages.pop();
    await vi.advanceTimersByTimeAsync(1);
    expect(skipWaiting).toHaveBeenCalledTimes(1);
  });

  it('4.8 the page that has come after it hasn’t been compared', async () => {
    const open = tabs(['/app', '/app/classes']);
    const { skipWaiting } = ask(open);
    open.pages.shift();
    await aSecond();
    expect(skipWaiting).not.toHaveBeenCalled();
  });
});

describe('4.8 a page has the worker look for a new release', () => {
  /** The page's port, and the look that ends when the test says so. */
  function looks() {
    const port = { postMessage: vi.fn() };
    const looking = later<ServiceWorkerRegistration>();
    const event = { ports: [port] } as unknown as ExtendableMessageEvent;
    const done = look(event, { update: () => looking.promise });
    return { answer: port.postMessage, looking, done };
  }

  it('4.8 and hears when it has looked, also without a connection', async () => {
    const { answer, looking, done } = looks();
    await Promise.resolve();
    expect(answer).not.toHaveBeenCalled();
    looking.fail(new TypeError('Failed to fetch'));
    await done;
    expect(answer).toHaveBeenCalledExactlyOnceWith(true);
  });

  it('4.8 after 10 seconds at the latest: while it looks no new release takes over', async () => {
    vi.useFakeTimers();
    const { answer, done } = looks();
    await vi.advanceTimersByTimeAsync(9_999);
    expect(answer).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(answer).toHaveBeenCalledExactlyOnceWith(true);
    vi.useRealTimers();
  });
});

describe('4.4.7 Background Sync', () => {
  it('4.4.7 D4 one page of the app is asked to sync, the one that was looked at last', async () => {
    const { pages, clients } = tabs(['/about', '/app/classes', '/app']);
    await askToSync(clients);
    expect(pages.map(({ postMessage }) => postMessage.mock.calls)).toEqual([
      [],
      [[{ type: 'sync' }]],
      [],
    ]);
  });

  it('4.4.7 D4 with none open nothing happens: the marks go up when the app opens next', async () => {
    const { pages, clients } = tabs(['/about', '/application']);
    await askToSync(clients);
    expect(pages.flatMap(({ postMessage }) => postMessage.mock.calls)).toEqual([]);
  });
});
