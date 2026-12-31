// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ToWorker } from './messages';
import { watchReleases, type TellOfRelease } from './new-release';

// 4.8, clarification o: which pages are told that a new version is ready, and what "Reload" does.
// That the browser hands over from one release to the next is proved in e2e/offline.spec.ts.

const OWN = ['/_next/static/chunks/main.js', '/_next/static/chunks/main.css'];
const HOUR_MS = 60 * 60 * 1000;

/** A release's service worker, with the files on its list. */
class Worker extends EventTarget {
  state: ServiceWorkerState = 'installing';
  readonly heard: string[] = [];
  /** What it finds when a page has it look for a new release. */
  look: () => void = () => undefined;
  /** Whether it says when it has looked. */
  answers = true;
  constructor(readonly files: readonly string[] = ['/_next/static/chunks/newer.js']) {
    super();
  }
  postMessage(message: ToWorker, [port]: MessagePort[] = []) {
    this.heard.push(message.type);
    if (message.type === 'runs') {
      port?.postMessage(message.files.every((file) => this.files.includes(file)));
    }
    if (message.type === 'look') {
      this.look();
      if (this.answers) port?.postMessage(true);
    }
  }
  become(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event('statechange'));
  }
}

/** The site's worker as this browser has it, and the newer one that the server has, if any. */
class Registration extends EventTarget {
  active: Worker | null;
  waiting: Worker | null = null;
  installing: Worker | null = null;
  /** What the server has: found at the next look. */
  next: Worker | null = null;
  /** The page's own way to look, which Safari may never come back from (ADR-0036). */
  readonly update = vi.fn();
  constructor(active = new Worker(OWN)) {
    super();
    this.active = active;
    active.look = () => {
      if (this.next !== null) this.find(this.next);
      this.next = null;
    };
  }
  looks() {
    return this.active?.heard.filter((message) => message === 'look').length;
  }
  find(worker: Worker) {
    this.installing = worker;
    this.dispatchEvent(new Event('updatefound'));
  }
  installed() {
    const worker = this.installing;
    this.installing = null;
    this.waiting = worker;
    worker?.become('installed');
  }
}

const reload = vi.fn();
const tell = vi.fn<TellOfRelease>();
const watch = (registration: Registration) => {
  watchReleases(registration as unknown as ServiceWorkerRegistration, tell);
};
/** Lets the questions and their answers arrive. */
const settle = () => new Promise((settled) => setTimeout(settled, 20));

function comeBack(after: number, visibility: DocumentVisibilityState = 'visible') {
  vi.setSystemTime(Date.now() + after);
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-09-15T09:00:00+05:30') });
  // With one from another site, as Vercel's analytics are, which no release has on its list.
  document.head.innerHTML = `<script src="${OWN[0] ?? ''}"></script><script>inline()</script>
    <script src="https://example.com/script.js"></script>`;
  vi.spyOn(document, 'styleSheets', 'get').mockReturnValue([
    { href: new URL(OWN[1] ?? '', document.baseURI).href },
    { href: null },
  ] as unknown as StyleSheetList);
  vi.stubGlobal('location', { reload });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('4.8 a new version says so', () => {
  it('4.8 once it has installed, to a page of an older one', async () => {
    const registration = new Registration();
    watch(registration);
    await settle();
    expect(tell).not.toHaveBeenCalled();
    registration.find(new Worker());
    await settle();
    expect(tell).not.toHaveBeenCalled();
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
    // Nothing happens by itself.
    expect(registration.waiting?.heard).toEqual(['runs']);
    expect(reload).not.toHaveBeenCalled();
  });

  it.each(OWN)(
    '4.8 a page that runs %s, which the new one lacks, is of an older one',
    async (file) => {
      const registration = new Registration();
      watch(registration);
      registration.find(new Worker(OWN.filter((own) => own !== file)));
      registration.installed();
      await vi.waitFor(() => {
        expect(tell).toHaveBeenCalledTimes(1);
      });
    },
  );

  it('4.8 also one that has waited since before this page was opened from its copy', async () => {
    const registration = new Registration();
    registration.waiting = new Worker();
    registration.waiting.state = 'installed';
    watch(registration);
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
  });

  it('4.8 and 10 seconds later when nobody says that it has been looked for', async () => {
    const active = new Worker(OWN);
    active.answers = false;
    const registration = new Registration(active);
    registration.waiting = new Worker();
    registration.waiting.state = 'installed';
    vi.useFakeTimers();
    watch(registration);
    await vi.waitFor(() => {
      expect(active.heard).toEqual(['look']);
    });
    await vi.advanceTimersByTimeAsync(9_000);
    expect(tell).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(tell).toHaveBeenCalledTimes(1);
  });

  it('4.8 and one that is still installing then', async () => {
    const registration = new Registration();
    registration.installing = new Worker();
    watch(registration);
    await settle();
    expect(tell).not.toHaveBeenCalled();
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
  });

  it.each([
    ['there has been another since', new Worker(['/_next/static/chunks/older.js'])],
    ['it has been taken back', new Worker(OWN)],
  ])('4.8 not to a page from the server for one that waited before: %s', async (_, active) => {
    const registration = new Registration(active);
    registration.waiting = new Worker();
    registration.waiting.state = 'installed';
    const { heard } = registration.waiting;
    // The server has the release that this page is of.
    active.look = () => {
      registration.find(new Worker(OWN));
      registration.installed();
    };
    watch(registration);
    await settle();
    expect(heard).toEqual(['runs']);
    expect(registration.waiting.heard).toEqual(['runs']);
    expect(tell).not.toHaveBeenCalled();
  });

  it('4.8 nor when the page hears of the newest one a moment after the look', async () => {
    const active = new Worker(OWN);
    const registration = new Registration(active);
    registration.waiting = new Worker();
    registration.waiting.state = 'installed';
    const found = new Worker(OWN);
    active.look = () => {
      registration.installing = found;
    };
    watch(registration);
    await settle();
    registration.find(found);
    registration.installed();
    await settle();
    expect(tell).not.toHaveBeenCalled();
  });

  it('4.8 also when the look is answered before the browser says that it installs', async () => {
    const active = new Worker(OWN);
    const registration = new Registration(active);
    const found = new Worker();
    found.state = 'parsed';
    active.look = () => {
      registration.installing = found;
    };
    watch(registration);
    comeBack(HOUR_MS);
    await settle();
    found.become('installing');
    registration.find(found);
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
  });

  it('4.8 one that never installs is no new version', async () => {
    const registration = new Registration();
    watch(registration);
    const broken = new Worker();
    registration.find(broken);
    broken.become('redundant');
    await settle();
    expect(broken.heard).toEqual([]);
    expect(tell).not.toHaveBeenCalled();
  });

  it('4.8 each version once, however often the pages ask for it', async () => {
    const registration = new Registration();
    watch(registration);
    watch(registration);
    registration.find(new Worker());
    registration.installed();
    await settle();
    comeBack(HOUR_MS);
    await settle();
    expect(tell).toHaveBeenCalledTimes(1);
    registration.find(new Worker());
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(2);
    });
  });
});

describe('4.8 looking for a new version', () => {
  it('4.8 OPS-N-006 when the student comes back to the page, once an hour', async () => {
    const registration = new Registration();
    watch(registration);
    comeBack(HOUR_MS - 1);
    comeBack(1, 'hidden');
    // Nor as the page opened: the browser looks then.
    expect(registration.looks()).toBe(0);
    registration.next = new Worker();
    comeBack(0);
    expect(registration.looks()).toBe(1);
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
    comeBack(HOUR_MS / 2);
    expect(registration.looks()).toBe(1);
    // It is the worker that looks. A page that did, and was left before its turn came, would have
    // Safari do nothing more with the registration.
    expect(registration.update).not.toHaveBeenCalled();
  });

  it('4.8 not at the first worker on the device: it is of the first page’s own release', async () => {
    const registration = new Registration();
    registration.active = null;
    registration.installing = new Worker(OWN);
    watch(registration);
    const first = registration.installing;
    registration.installed();
    await settle();
    expect(first.heard).toEqual([]);
  });
});

describe('4.8 "Reload"', () => {
  /** The worker that waits, and what the student presses. */
  async function ready() {
    const registration = new Registration();
    watch(registration);
    const worker = new Worker();
    registration.find(worker);
    registration.installed();
    await vi.waitFor(() => {
      expect(tell).toHaveBeenCalledTimes(1);
    });
    const [press] = tell.mock.calls[0] ?? [];
    if (press === undefined) throw new Error('Nobody was told.');
    return { worker, press };
  }

  it('4.8 has the new version take over first, then loads the page again', async () => {
    const { worker, press } = await ready();
    press();
    await settle();
    expect(worker.heard).toEqual(['runs', 'SKIP_WAITING']);
    expect(reload).not.toHaveBeenCalled();
    worker.become('activating');
    worker.become('activated');
    await settle();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it.each<ServiceWorkerState>(['activated', 'redundant'])(
    '4.8 loads the page at once when the version is %s by then',
    async (state) => {
      const { worker, press } = await ready();
      worker.become(state);
      press();
      expect(reload).toHaveBeenCalledTimes(1);
      expect(worker.heard).toEqual(['runs']);
    },
  );

  it('PERF-N-004 waits no longer than 2 seconds for the older version to finish', async () => {
    const { worker, press } = await ready();
    vi.useFakeTimers();
    press();
    await vi.advanceTimersByTimeAsync(1_999);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(reload).toHaveBeenCalledTimes(1);
    worker.become('activating');
    await vi.advanceTimersByTimeAsync(5_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
