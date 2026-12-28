import { expect, type Cookie, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { NEXT_RELEASE, test } from './connection';
import {
  atHome,
  card,
  mark,
  SIGNED_IN,
  signInOnboarded,
  studentFor,
  TEST_MORNING,
} from './journeys';
import { appSettled, watchConsole } from './page-checks';

// The service worker (4.8, ADR-0036): what opens without a connection, and that the copies of pages
// that this browser keeps hold nothing of a student's but their ID and go with them (4.4.9).

test.use({ serviceWorkers: 'allow' });
// In turn: the students are shared.
test.describe.configure({ mode: 'default' });

const FIRST_PAGES = ['/app', '/app/classes', '/app/classes/any'];
/** D3: every page of the app that a browser may keep. */
const KEPT_PAGES = [
  ...FIRST_PAGES,
  '/app/calendar',
  '/app/focus',
  '/app/friends',
  '/app/groups',
  '/app/notifications',
  '/app/settings',
  '/app/settings/appearance',
  '/app/stats',
  '/app/tasks',
  '/app/timetable',
].sort();
/** An empty cache named for the student: whose the copies are. */
const MARK = 'attendo-app-student-';

const title = (page: Page) => page.getByRole('heading', { level: 1 });
const syncStatus = (page: Page) => page.getByRole('status', { name: 'Sync status' });

function cacheNames(page: Page): Promise<string[]> {
  return page.evaluate(() => caches.keys());
}

/** The copies of pages that this browser keeps, by address: the app's, or the public ones. */
async function keptPages(page: Page, whose = 'attendo-app-'): Promise<Map<string, string>> {
  const pages = await page.evaluate(async (start) => {
    const found: [string, string][] = [];
    for (const name of (await caches.keys()).filter((one) => one.startsWith(start))) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const html = await (await cache.match(request))?.text();
        found.push([new URL(request.url).pathname, html ?? '']);
      }
    }
    return found;
  }, whose);
  return new Map(pages);
}

async function keptAddresses(page: Page): Promise<string[]> {
  return [...(await keptPages(page)).keys()].sort();
}

interface SharedData {
  student?: {
    displayName: string;
    institutionId: string;
    programmeId: string;
    term: { id: string; endsOn: string };
  };
  college?: unknown;
}

/** The device's copy of the shared data (4.6), as TanStack Query's persister writes it. */
async function sharedData(page: Page): Promise<SharedData> {
  interface Copy {
    value: { clientState: { queries: { queryKey: string[]; state: { data: unknown } }[] } };
  }
  const copies = await page.evaluate(async () => {
    const [database] = await indexedDB.databases();
    if (database?.name === undefined) return [];
    const opening = indexedDB.open(database.name);
    return new Promise<Copy[]>((resolve) => {
      opening.onsuccess = () => {
        const db = opening.result;
        const asking = db.transaction('shared').objectStore('shared').getAll();
        asking.onsuccess = () => {
          db.close();
          resolve(asking.result as Copy[]);
        };
      };
    });
  });
  const queries = copies.flatMap(({ value }) => value.clientState.queries);
  return Object.fromEntries(
    queries.map(({ queryKey, state }) => [queryKey[0], state.data]),
  ) as SharedData;
}

/** Marks DSA present on Monday, on Classes without a connection, and waits until that is saved. */
async function markOffline(page: Page): Promise<void> {
  await page.goto('/app/classes?date=2026-09-14');
  await mark(page, 'DSA', 'Present').click();
  await expect(page.getByText('Marked DSA present')).toBeVisible();
  await expect(card(page, 'DSA')).toContainText('100%');
}

/** Home, once this device has all it needs to open the app without a connection. */
async function opensOffline(page: Page): Promise<void> {
  await atHome(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect.poll(() => keptAddresses(page)).toEqual(FIRST_PAGES);
  // Written a second after it came.
  await expect.poll(() => sharedData(page)).toHaveProperty('college');
  await appSettled(page);
}

/**
 * Collects what the page logs but for what can't be helped without a connection: the browser says
 * of each request that it failed, and Next.js that it opens a link's page afresh instead.
 */
function watchOffline(page: Page): () => string[] {
  const problems = watchConsole(page);
  const expected = [
    /^error: Failed to load resource: net::ERR_INTERNET_DISCONNECTED$/u,
    /^error: Failed to load resource: WebKit encountered an internal error$/u,
    /^error: Failed to fetch RSC payload for \S+\. Falling back to browser navigation\. /u,
  ];
  return () => problems.filter((line) => !expected.some((one) => one.test(line)));
}

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: TEST_MORNING });
});

test.describe('4.8 the app without a connection', { tag: '@smoke' }, () => {
  test.use({ storageState: SIGNED_IN });

  test('PERF-N-008 4.8 opens on another day, pages that were never opened too, and saves marks', async ({
    page,
    context,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    const problems = watchOffline(page);
    await context.setOffline(true);
    // The session's hour is long over, and it can't be renewed now.
    await page.clock.setSystemTime(Date.now() + 24 * 60 * 60 * 1000);

    await markOffline(page);
    await expect(syncStatus(page)).toHaveText('Offline, changes saved on this device');
    await page.reload();
    await expect(card(page, 'DSA')).toContainText('100%');

    await test.step('a subject, and the sheet that edits it', async () => {
      await card(page, 'DSA').getByRole('link').click();
      await expect(title(page)).toHaveText('DSA');
      await expect(page).toHaveURL(/\/app\/classes\/[0-9a-f-]{36}\?date=2026-09-14$/u);
      await page.getByRole('button', { name: 'Edit subject' }).click();
      await expect(page.getByRole('dialog', { name: 'Edit subject' })).toBeVisible();
      await page.keyboard.press('Escape');
    });
    await test.step('Swipe, and the avatar’s menu', async () => {
      await page.goto('/app/classes?date=2026-09-14&mode=swipe');
      await expect(page.locator('.ui-swipe__card--front')).toBeVisible();
      await page.getByRole('button', { name: 'Account menu' }).click();
      await page.getByRole('menuitem', { name: 'Settings' }).click();
      await expect(title(page)).toHaveText("You're offline");
    });
    expect(problems()).toEqual([]);
  });

  test('4.8 9.12 a page that isn’t on the device says so, and opens by itself later', async ({
    page,
    context,
  }) => {
    await page.goto('/app');
    await opensOffline(page);
    // Any public page that was opened before opens again.
    await page.goto('/help');
    const help = (await title(page).textContent()) ?? '';
    await page.goto('/app/tasks');
    await expect.poll(() => keptAddresses(page)).toContain('/app/tasks');
    await context.setOffline(true);

    await page.goto('/help');
    await expect(title(page)).toHaveText(help);
    await page.goto('/app/tasks');
    await expect(title(page)).toHaveText('Tasks');
    for (const never of ['/about', '/app/settings/account']) {
      await page.goto(never);
      await expect(title(page)).toHaveText("You're offline");
    }
    await page.getByRole('link', { name: 'Open Classes' }).click();
    await expect(title(page)).toHaveText('Classes');
    await page.goBack();
    await expect(title(page)).toHaveText("You're offline");
    // While its script is still starting, the page doesn't hear that the connection is back.
    await expect(async () => {
      await context.setOffline(true);
      await context.setOffline(false);
      await expect(title(page)).toHaveText('Account', { timeout: 2000 });
    }).toPass();
  });

  test('4.8 a public page opens from its copy at once, and is up to date by the next visit', async ({
    page,
    context,
    connection,
  }) => {
    await page.goto('/app');
    await opensOffline(page);
    await page.goto('/help');
    const copy = async () => (await keptPages(page, 'attendo-public-pages-')).get('/help');
    await expect.poll(copy).toContain('<h1');
    const edition = page.locator('meta[name="edition"]');
    const change = (content: string) => {
      connection.edit('/help', (html) =>
        html.replace('</head>', `<meta name="edition" content="${content}"/></head>`),
      );
    };

    change('second');
    const letGo = connection.hold('/help');
    await page.goto('/help');
    await expect(edition).toHaveCount(0);
    letGo();
    await expect.poll(copy).toContain('content="second"');
    await page.goto('/help');
    await expect(edition).toHaveAttribute('content', 'second');

    // One of the next release can't be kept: it names files that this browser doesn't have.
    const file = '/_next/static/chunks/of-the-next-release.js';
    change(file);
    await page.goto('/help');
    await expect(edition).toHaveAttribute('content', 'second');
    await expect.poll(copy).toBeUndefined();
    await page.goto('/help');
    await expect(edition).toHaveAttribute('content', file);
    await context.setOffline(true);
    await page.goto('/help');
    await expect(title(page)).toHaveText("You're offline");
  });

  test('4.8 opens while a new version waits, and once that has taken over', async ({
    page,
    context,
    connection,
  }) => {
    await page.goto('/app');
    await opensOffline(page);
    await connection.release();
    await page.reload();
    const waits = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.getRegistration();
        return registration?.waiting?.state;
      });
    await expect.poll(waits).toBe('installed');
    await context.setOffline(true);
    await page.goto('/app/classes?date=2026-09-14');
    await expect(card(page, 'DSA')).toBeVisible();

    // A version takes over once no page of the older one has been open for a moment.
    await page.close();
    await expect(async () => {
      const next = await context.newPage();
      await next.goto('/app/classes?date=2026-09-14');
      await expect(card(next, 'DSA')).toBeVisible();
      const caches = await cacheNames(next);
      await next.close();
      expect(caches.filter((name) => name.includes('-pages-'))).toEqual([
        `attendo-app-pages-${NEXT_RELEASE}`,
      ]);
    }).toPass();
  });
});

test.describe('4.4.9 the copies of pages that a browser keeps', { tag: '@smoke' }, () => {
  test('4.4.9 show nothing to the next student on the browser, however slow the connection', async ({
    page,
    context,
    connection,
  }, testInfo) => {
    test.slow();
    await signInOnboarded(page, studentFor('offline', testInfo.project.name));
    await opensOffline(page);
    await context.setOffline(true);
    await markOffline(page);
    await page.goto('/app');
    await expect(page.getByRole('main')).toContainText('100%');

    // Their session ends without a sign-out, and the next student's begins.
    await page.goto('about:blank');
    await context.clearCookies();
    const { cookies } = JSON.parse(readFileSync(SIGNED_IN, 'utf8')) as { cookies: Cookie[] };
    await context.addCookies(cookies);
    await context.setOffline(false);
    const problems = watchConsole(page);
    await page.addInitScript(() => {
      new MutationObserver(() => {
        if (document.querySelector('main')?.innerText.includes('100%') === true) {
          reportError(new Error("The first student's marks show."));
        }
      }).observe(document, { childList: true, subtree: true, characterData: true });
    });
    const beside = await context.newPage();
    await beside.goto('/help');
    const letHomeGo = connection.hold('/app');
    // Three seconds later the kept copy stands in. It sees whose session this is: all copies go.
    await page.goto('/app', { waitUntil: 'commit' });
    await expect.poll(() => keptAddresses(beside)).toEqual([]);
    letHomeGo();
    await atHome(page);
    await expect(page.getByRole('main')).toContainText('No attendance marked yet.');
    expect(problems).toEqual([]);
  });

  test('AUTH-F-006 4.4.9 hold nothing of the student’s but their ID, and signing out deletes them', async ({
    page,
  }, testInfo) => {
    test.slow();
    const email = studentFor('offline', testInfo.project.name);
    await signInOnboarded(page, email);
    await opensOffline(page);
    // Home has more in it now than the copy that answers every address of it.
    await page.goto('/app?welcome=1');
    await expect(page.getByRole('main')).toContainText("You're all set");
    await page.goto('/app/settings/account');
    await expect(page.getByRole('main')).toContainText(email);
    await page.goto('/app/settings/academics');
    await expect(title(page)).toHaveText('Academics');
    await page.goto('/console');
    await page.goto('/api/health');
    await page.goto('/app/settings');
    await expect.poll(() => keptAddresses(page)).toEqual([...FIRST_PAGES, '/app/settings']);
    // As each of them has it do on the first visit.
    await page.evaluate(
      (addresses) => {
        navigator.serviceWorker.controller?.postMessage({ type: 'keep', addresses });
      },
      [...KEPT_PAGES, '/app/settings/account', '/app/settings/academics', '/console', '/help'],
    );
    await expect.poll(() => keptAddresses(page)).toEqual(KEPT_PAGES);

    const { student } = await sharedData(page);
    if (student === undefined) throw new Error('The device has no copy of the student.');
    const { displayName, institutionId, programmeId, term } = student;
    const more = [email, displayName, institutionId, programmeId, term.id, 'all set'];
    const whose = (await cacheNames(page)).find((name) => name.startsWith(MARK)) ?? '';
    for (const [address, html] of await keptPages(page)) {
      expect(html, address).toContain(whose.slice(MARK.length));
      expect(
        more.filter((text) => html.includes(text)),
        address,
      ).toEqual([]);
    }

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in(\?next=%2Fapp)?$/u);
    const ofStudent = (await cacheNames(page)).filter((name) => name.startsWith('attendo-app-'));
    expect(ofStudent).toEqual([]);
  });

  test('4.8 a change of semester shows without a connection too', async ({
    page,
    context,
  }, testInfo) => {
    test.slow();
    await signInOnboarded(page, studentFor('offline', testInfo.project.name));
    await opensOffline(page);
    await page.goto('/app/settings/academics');
    await page.getByRole('button', { name: 'Change programme or semester' }).click();
    await page.getByRole('radio', { name: /^Semester II/u }).check();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Save subjects' }).click();
    await expect(page.getByRole('heading', { name: 'Subjects', exact: true })).toBeFocused();
    const lastDay = async () => (await sharedData(page)).student?.term.endsOn;
    await expect.poll(lastDay).toBe('2027-05-14');
    await context.setOffline(true);

    await page.clock.setSystemTime(new Date('2027-01-12T09:00:00+05:30'));
    await page.goto('/app/classes');
    await card(page, 'CN').getByRole('link').click();
    await expect(title(page)).toHaveText('CN');
  });
});
