import { expect, type Cookie, type Locator, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { FIRST_PAGES, KEPT_PAGES } from '../src/lib/pwa/kept-pages';
import { SYNC_TAG } from '../src/lib/pwa/messages';
import { NEXT_RELEASE, test } from './connection';
import {
  cacheNames,
  keptAddresses,
  keptPages,
  opensOffline,
  sharedData,
  syncStatus,
  watchOffline,
} from './device';
import {
  atHome,
  card,
  mark,
  SIGNED_IN,
  signIn,
  signInOnboarded,
  studentFor,
  TEST_MORNING,
} from './journeys';
import { otherDevice } from './other-device';
import { appSettled, tabOrder, watchConsole } from './page-checks';

// The service worker (4.8, ADR-0036): what opens without a connection, and that the copies of pages
// that this browser keeps hold nothing of a student's but their ID and go with them (4.4.9).

test.use({ serviceWorkers: 'allow' });
// In turn: the students are shared.
test.describe.configure({ mode: 'default' });

/** An empty cache named for the student: whose the copies are. */
const MARK = 'attendo-app-student-';

const title = (page: Page) => page.getByRole('heading', { level: 1 });

const NEW_VERSION = 'A new version is ready';
/** For what the page and the browser do once they are idle, on a busy machine too. */
const IN_ITS_TIME = { timeout: 15_000 };

/** The releases whose copies of the app's pages this browser has. */
async function releases(page: Page): Promise<string[]> {
  const pages = /^attendo-app-pages-(.+)$/u;
  return (await cacheNames(page)).flatMap((name) => pages.exec(name)?.[1] ?? []);
}

/** The state of the worker that waits to take over, if there is one. */
function waiting(page: Page): Promise<ServiceWorkerState | undefined> {
  return page.evaluate(async () => {
    const registration = await navigator.serviceWorker.getRegistration();
    return registration?.waiting?.state;
  });
}

/** The student comes back to this tab an hour later. */
async function comeBackLater(page: Page): Promise<void> {
  await page.clock.fastForward('01:00:00');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

/** Marks DSA present on Monday, on Classes without a connection, and waits until that is saved. */
async function markOffline(page: Page): Promise<void> {
  await page.goto('/app/classes?date=2026-09-14');
  await mark(page, 'DSA', 'Present').click();
  await expect(page.getByText('Marked DSA present')).toBeVisible();
  await expect(card(page, 'DSA')).toContainText('100%');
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
    await test.step('which fits beside the bell on the narrowest phone', async () => {
      const size = page.viewportSize();
      await page.setViewportSize({ width: 320, height: 568 });
      await expect(async () => {
        const chip = await syncStatus(page).getByText('Offline').boundingBox();
        const bell = await page.getByRole('link', { name: 'Notifications' }).boundingBox();
        if (chip === null || bell === null) throw new Error('Not on the page.');
        expect(chip.x).toBeGreaterThan(0);
        expect(chip.x + chip.width).toBeLessThan(bell.x);
      }).toPass({ timeout: 5000 });
      if (size) await page.setViewportSize(size);
    });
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
    // Any public page that was opened before opens again: the landing page too, although it names
    // pictures that the worker doesn't have.
    const opened = new Map<string, string>();
    for (const address of ['/', '/help']) {
      await page.goto(address);
      opened.set(address, (await title(page).textContent()) ?? '');
    }
    const publicPages = async () => [...(await keptPages(page, 'attendo-public-pages-')).keys()];
    await expect.poll(async () => (await publicPages()).sort()).toEqual([...opened.keys()]);
    await page.goto('/app/tasks');
    await expect.poll(() => keptAddresses(page)).toContain('/app/tasks');
    await context.setOffline(true);

    for (const [address, words] of opened) {
      await page.goto(address);
      await expect(title(page)).toHaveText(words);
    }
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

  test('4.8 4.4.9 when nothing gets through, a pressed link opens the copy, and signing out changes nothing', async ({
    page,
    connection,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    await page.goto('/app/classes');
    await appSettled(page);
    const problems = watchConsole(page);
    connection.silence();
    /** How long the page takes from the press until it has its title. */
    const open = async (link: Locator, name: string) => {
      const pressed = Date.now();
      await link.click();
      await expect(title(page)).toHaveText(name, IN_ITS_TIME);
      return Date.now() - pressed;
    };
    // The first link gives the network its 3 seconds, and the next ones know.
    const home = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Home' });
    expect(await open(home, 'Good morning, Student 2')).toBeGreaterThan(3_000);
    // In Playwright's WebKit a page is loaded only once its manifest has come, which waits too.
    const soon = { waitUntil: 'commit' } as const;
    await page.goBack(soon);
    expect(await open(card(page, 'DSA').getByRole('link'), 'DSA')).toBeLessThan(3_000);

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page.getByText("Attendo can't be reached.")).toBeVisible(IN_ITS_TIME);
    await page.reload(soon);
    await expect(title(page)).toHaveText('DSA');
    expect(await keptAddresses(page)).toEqual([...FIRST_PAGES].sort());
    expect(problems).toEqual([]);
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

  test('4.8 opens while a new version waits, and takes it over once no other page is open', async ({
    page,
    context,
    connection,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    const beside = await context.newPage();
    await beside.goto('/help');
    connection.release();
    await page.reload();
    await expect.poll(() => waiting(page), IN_ITS_TIME).toBe('installed');
    await context.setOffline(true);
    await page.goto('/app/classes?date=2026-09-14');
    await expect(card(page, 'DSA')).toBeVisible();
    expect(await releases(page)).toContain(NEXT_RELEASE);
    expect(await releases(page)).toHaveLength(2);

    // Nobody is told of it: every page that is opened has come with that version.
    await beside.close();
    await page.reload();
    await expect.poll(() => releases(page), IN_ITS_TIME).toEqual([NEXT_RELEASE]);
    await expect(page.getByText(NEW_VERSION)).toHaveCount(0);
    await page.reload();
    await expect(card(page, 'DSA')).toBeVisible();
  });

  test('4.8 a page that is left while the browser looks for a new version holds up nothing', async ({
    page,
    context,
    connection,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    const beside = await context.newPage();
    await beside.goto('/help');
    const letGo = connection.hold('/sw.js');
    const before = connection.asked('/sw.js');
    const looked = beside.evaluate(async () => {
      await (await navigator.serviceWorker.getRegistration())?.update();
    });
    await expect.poll(() => connection.asked('/sw.js'), IN_ITS_TIME).toBeGreaterThan(before);
    // In Safari whatever else a page asks of the registration waits for its turn behind that, and a
    // page that has gone by then holds up all that comes after it, in every tab.
    await page.goto('/app/settings');
    await expect.poll(() => keptAddresses(page), IN_ITS_TIME).toContain('/app/settings');
    await comeBackLater(page);
    await page.goto('/app');
    letGo();
    await looked;
    await beside.close();
    connection.release();
    await page.reload();
    await expect.poll(() => releases(page), IN_ITS_TIME).toEqual([NEXT_RELEASE]);
  });

  test('4.8 a new version says so in a tab that stays open, and “Reload” loads that tab alone', async ({
    page,
    context,
    connection,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    const beside = await context.newPage();
    await beside.clock.install({ time: TEST_MORNING });
    await beside.goto('/app/tasks');
    await appSettled(beside);
    const tabs = [page, beside];
    for (const tab of tabs) await tab.evaluate(() => Object.assign(window, { stays: true }));
    const stays = (tab: Page) => tab.evaluate(() => 'stays' in window);

    const [file] = await page.evaluate(() => {
      const files = Array.from(document.scripts, ({ src }) => src && new URL(src).pathname);
      return files.filter((path) => path.startsWith('/_next/static/'));
    });
    connection.release(file);
    // The student comes back to the first tab an hour later. While the browser is still looking for
    // the other tab, which has just been opened, it finds the older release for both.
    await expect(async () => {
      await comeBackLater(page);
      await expect.poll(() => waiting(page)).toBe('installed');
    }).toPass();
    for (const tab of tabs) await expect(tab.getByText(NEW_VERSION)).toBeVisible();
    // It waits for the student, and stays while they go on.
    await page.clock.fastForward('00:10:00');
    await page.getByRole('navigation', { name: 'Main' }).getByText('Tasks').click();
    await expect(title(page)).toHaveText('Tasks');
    await expect(page.getByText(NEW_VERSION)).toBeVisible();
    expect([await stays(page), await stays(beside)]).toEqual([true, true]);
    expect(await releases(page)).toHaveLength(2);

    await page.getByRole('button', { name: 'Reload' }).click();
    await page.waitForFunction(() => !('stays' in window));
    await expect(title(page)).toHaveText('Tasks');
    await expect.poll(() => releases(page)).toEqual([NEXT_RELEASE]);
    await expect(page.getByText(NEW_VERSION)).toHaveCount(0);
    expect(await stays(beside)).toBe(true);
    await test.step('A11Y-N-001 it covers nothing that has the focus (WCAG 2.4.11)', async () => {
      await beside.setViewportSize({ width: 320, height: 568 });
      await beside.getByRole('navigation', { name: 'Main' }).getByText('Classes').click();
      await expect(card(beside, 'DSA')).toBeVisible();
      await appSettled(beside);
      const names: string[] = [];
      while (!names.at(-1)?.startsWith('Add a subject')) names.push(...(await tabOrder(beside, 1)));
      expect(names.filter((name) => name.endsWith('(covered)'))).toEqual([]);
      // It waits while a sheet or a menu is open, which it would cover.
      const waitsFor = async (panel: 'dialog' | 'menu') => {
        await expect(beside.getByRole(panel)).toBeVisible();
        await expect(beside.getByText(NEW_VERSION)).toBeHidden();
        await beside.keyboard.press('Escape');
        await expect(beside.getByText(NEW_VERSION)).toBeVisible();
      };
      await beside.keyboard.press('Enter');
      await waitsFor('dialog');
      await beside.getByRole('button', { name: 'Account menu' }).click();
      await waitsFor('menu');
      // Swipe's buttons stick above it.
      await beside.getByText('Swipe', { exact: true }).click();
      const present = beside.getByRole('button', { name: 'Present', exact: true });
      await expect(present).toBeVisible();
      await beside.evaluate(() => {
        window.scrollTo(0, 0);
      });
      const [button, message] = [
        await present.boundingBox(),
        await beside.locator('.ui-toast').boundingBox(),
      ];
      expect((button?.y ?? Infinity) + (button?.height ?? 0)).toBeLessThan(message?.y ?? 0);
    });
    await beside.getByRole('button', { name: 'Close' }).click();
    await expect(beside.getByText(NEW_VERSION)).toHaveCount(0);
    expect(await stays(beside)).toBe(true);
  });

  test('4.4.7 D4 Chrome and Edge have the page sync once a waiting mark can go up', async ({
    page,
    context,
    browserName,
  }) => {
    interface WithBackgroundSync {
      sync?: { getTags: () => Promise<string[]> };
    }
    const tags = () =>
      page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready;
        return (registration as WithBackgroundSync).sync?.getTags();
      });
    await page.addInitScript(() => {
      navigator.serviceWorker.addEventListener('message', ({ data }: MessageEvent<unknown>) => {
        Object.assign(window, { told: data });
      });
    });
    const told = () => page.evaluate(() => (window as { told?: unknown }).told);
    await page.goto('/app');
    await opensOffline(page);
    // Other tests share the student: the mark may not reach the server.
    await page.route('**/rest/v1/rpc/*', (route) => route.abort());
    await context.setOffline(true);
    await markOffline(page);
    // Safari has nothing of the kind: only the page itself sees that the connection is back.
    await expect.poll(tags).toEqual(browserName === 'chromium' ? [SYNC_TAG] : undefined);
    if (browserName !== 'chromium') return;
    expect(await told()).toBeUndefined();
    await context.setOffline(false);
    await expect.poll(told).toEqual({ type: 'sync' });
  });

  test('4.8 in an emergency another worker takes this one away, with all that it keeps', async ({
    page,
    connection,
  }) => {
    test.slow();
    await page.goto('/app');
    await opensOffline(page);
    connection.takeWorkerAway();
    // It comes while the page is still loading, and has to let it finish: Chromium can fail what a
    // page asks for at the moment of the hand-over. The older one may go while it's asked, which
    // Safari reports as an error.
    await page.addInitScript(() => {
      navigator.serviceWorker
        .getRegistration()
        .then((older) => older?.update())
        .catch(() => undefined);
    });
    const problems = watchConsole(page);
    await page.goto('/app/classes');
    const left = () =>
      page.evaluate(async () => {
        const workers = await navigator.serviceWorker.getRegistrations();
        return [...workers.map(({ scope }) => scope), ...(await caches.keys())];
      });
    await expect.poll(left, IN_ITS_TIME).toEqual([]);
    await page.goto('/help');
    expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
    expect(problems).toEqual([]);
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
    await expect.poll(() => keptAddresses(page)).toEqual([...FIRST_PAGES, '/app/settings'].sort());
    // As each of them has it do on the first visit.
    await page.evaluate(
      (addresses) => {
        navigator.serviceWorker.controller?.postMessage({ type: 'keep', addresses });
      },
      [...KEPT_PAGES, '/app/settings/account', '/app/settings/academics', '/console', '/help'],
    );
    await expect.poll(() => keptAddresses(page)).toEqual([...KEPT_PAGES].sort());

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
});

test.describe('4.8 what a student changes, without a connection', { tag: '@smoke' }, () => {
  test('4.8 4.4.4 TT-F-001 CAL-F-002 HOME-F-002 the timetable and the calendar open without a connection, take changes and send them later', async ({
    page,
    context,
    browser,
  }, testInfo) => {
    test.slow();
    const student = studentFor('offline', testInfo.project.name);
    await signInOnboarded(page, student);
    const { addClasses } = await otherDevice(student);
    await addClasses([['Data Structures and Applications', 2, '09:00', '09:50']]);
    const nextClass = (on: Page) => on.getByRole('region', { name: 'Next class' });
    await page.reload();
    await expect(nextClass(page)).toContainText('Now: DSA, until 9:50 AM');
    await opensOffline(page);
    await expect.poll(() => sharedData(page)).toHaveProperty('college-events');
    const problems = watchOffline(page);
    await context.setOffline(true);

    const form = page.getByRole('dialog');
    const save = async () => {
      await form.getByRole('button', { name: 'Save' }).click();
      await expect(form).toBeHidden();
    };
    await test.step('a class is moved', async () => {
      await page.goto('/app/timetable');
      await page.getByRole('button', { name: 'DSA 9:00 AM to 9:50 AM' }).click();
      await form.getByLabel('Starts').fill('14:00');
      await form.getByLabel('Ends').fill('14:50');
      await save();
      await expect(page.getByRole('button', { name: 'DSA 2:00 PM to 2:50 PM' })).toBeVisible();
      await expect(syncStatus(page)).toHaveText('Offline, changes saved on this device');
    });
    await test.step('an exam is added beside the college’s', async () => {
      await page.goto('/app/calendar');
      await expect(page.getByRole('button', { name: /16 Sept?: 1st Assessment/u })).toBeVisible();
      await page.getByRole('button', { name: 'Add event' }).click();
      await form.getByLabel('Title').fill('DSA quiz');
      await form.getByLabel('Kind').selectOption('Exam');
      await save();
      const today = page.getByRole('region', { name: /^Today, /u });
      await expect(today).toContainText('DSA quiz');
      await page.reload();
      await expect(today).toContainText('DSA quiz');
      await expect(today).toContainText('2:00 PM to 2:50 PM');
    });

    /** What Home then says, here and, once it is sent, on the student's laptop. */
    const expectBoth = async (on: Page) => {
      await expect(nextClass(on)).toContainText('Next: DSA at 2:00 PM');
      await expect(on.getByRole('region', { name: 'Exams' })).toContainText('DSA quiz');
    };
    await page.goto('/app');
    await expectBoth(page);
    const other = await browser.newContext();
    const laptop = await other.newPage();
    await laptop.clock.install({ time: TEST_MORNING });
    await signIn(laptop, student);
    await expect(nextClass(laptop)).toContainText('Now: DSA, until 9:50 AM');
    await context.setOffline(false);
    await expect(syncStatus(page)).toHaveText('Saved', IN_ITS_TIME);
    await laptop.reload();
    await expectBoth(laptop);
    expect(problems()).toEqual([]);
    await other.close();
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
