import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { SIGNED_IN } from './journeys';
import { answer, appSettled, errorAlert, seriousAxeIssues } from './page-checks';
import { hold } from './slow-network';

// Stage 1 TG10's proof for the app shell (spec 4.3, 9.6, 9.9): the keyboard order, the current
// item, both breakpoints and axe in both themes, on the real /app pages for a seeded student
// signed in once per run (signed-in.setup.ts, TG15).

test.use({ storageState: SIGNED_IN });

const PHONE = { width: 390, height: 844 };
const WIDE = { width: 1280, height: 800 };
const PRIMARY = ['Home', 'Classes', 'Tasks', 'Focus', 'Stats'];
const SECONDARY = ['Groups', 'Calendar', 'Timetable', 'Friends', 'Notifications', 'Settings'];

async function open(page: Page, tab?: string) {
  const path = tab ? `/app/${tab}` : '/app';
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(path);
  await expect(page.locator('h1')).toHaveCount(1);
}

/**
 * The key that moves focus to the next link. WebKit's Tab skips links unless the system's
 * "keyboard navigation" setting is on; Option-Tab (Alt+Tab) always includes them.
 */
function nextKey(page: Page): string {
  return page.context().browser()?.browserType().name() === 'webkit' ? 'Alt+Tab' : 'Tab';
}

/** Presses Tab `count` times and names each element that takes focus. */
async function tabOrder(page: Page, count: number): Promise<string[]> {
  const names: string[] = [];
  for (let step = 0; step < count; step += 1) {
    await page.keyboard.press(nextKey(page));
    names.push(
      await page.evaluate(async () => {
        // WebKit scrolls to it with the next frame.
        await new Promise((drawn) => {
          requestAnimationFrame(() => requestAnimationFrame(drawn));
        });
        const focused = document.activeElement;
        if (!focused) return '';
        const name = focused.getAttribute('aria-label') ?? focused.textContent.trim();
        // A focused navigation item must show the 9.2 ring.
        const ring = getComputedStyle(focused).outlineStyle !== 'none';
        if (focused.matches('.ui-nav__item, .ui-button') && !ring) return `${name} (no ring)`;
        // The navigation may not cover any of what the page has.
        const nav = document.querySelector('.ui-nav')?.getBoundingClientRect();
        const box = focused.getBoundingClientRect();
        const covered =
          focused.closest('main') && nav && box.left < nav.right && box.bottom > nav.top;
        return covered ? `${name} (covered)` : name;
      }),
    );
  }
  return names;
}

test.describe('9.6 the app shell', { tag: '@smoke' }, () => {
  test('9.6 phones get the bottom bar with the 5 primary items, the bell and the avatar', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    // The longest page: a card for each of the student's subjects.
    await open(page, 'classes');
    await appSettled(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    const bar = await nav.boundingBox();
    expect(bar).toMatchObject({ y: PHONE.height - 64, height: 64, width: PHONE.width });
    for (const name of PRIMARY) await expect(nav.getByRole('link', { name })).toBeVisible();
    for (const name of SECONDARY) await expect(nav.getByRole('link', { name })).toBeHidden();
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expect(header.getByRole('button', { name: 'Account menu' })).toBeVisible();
    // Longer than the screen, it ends above the bar (mobile WebKit has no mouse wheel, so the page
    // scrolls itself, by whole pixels).
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const main = await page.getByRole('main').boundingBox();
    expect(main?.height ?? 0).toBeGreaterThan(PHONE.height);
    const end = Math.floor((main?.y ?? 0) + (main?.height ?? 0));
    expect(end).toBeLessThanOrEqual(PHONE.height - 64);
  });

  test('9.6 wide screens get the 248 px sidebar with all 11 items, and the avatar alone', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    expect(await nav.boundingBox()).toMatchObject({ x: 0, y: 0, width: 248, height: WIDE.height });
    for (const name of [...PRIMARY, ...SECONDARY]) {
      await expect(nav.getByRole('link', { name })).toBeVisible();
    }
    // Notifications lives in the sidebar here, so the header's bell is hidden.
    const header = page.getByRole('banner');
    await expect(header.getByRole('button', { name: 'Account menu' })).toBeVisible();
    await expect(header.getByRole('link', { includeHidden: true })).toHaveCount(1);
    await expect(header.getByRole('link')).toHaveCount(0);
    // The page sits beside the sidebar, not under it.
    expect((await page.getByRole('heading', { level: 1 }).boundingBox())?.x).toBeGreaterThan(248);
  });

  test('A11Y-N-001 the current tab is marked, in the navigation and the header', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await open(page, 'timetable');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav.locator('[aria-current="page"]')).toHaveText('Timetable');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Timetable');

    await page.setViewportSize(PHONE);
    await open(page, 'notifications');
    const bell = page.getByRole('banner').getByRole('link', { name: 'Notifications' });
    await expect(bell).toHaveAttribute('aria-current', 'page');
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  });

  test('HOME-F-001 4.8 A11Y-N-001 the avatar opens a menu with the other pages, "Install app" and "Sign out"', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, 'settings');
    await appSettled(page);
    // As Chrome and Edge do once Attendo can be installed.
    await page.evaluate(() => window.dispatchEvent(new Event('beforeinstallprompt')));
    const avatar = page.getByRole('button', { name: 'Account menu' });
    // The seeded student's name is "Student 2".
    await expect(avatar).toHaveText('S');
    await avatar.click();
    const menu = page.getByRole('menu', { name: 'Account menu' });
    const items = menu.getByRole('menuitem');
    await expect(items).toHaveText([
      'Groups',
      'Calendar',
      'Timetable',
      'Friends',
      'Settings',
      'Install app',
      'Sign out',
    ]);
    await expect(menu.locator('[aria-current="page"]')).toHaveText('Settings');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }
    await items.filter({ hasText: 'Groups' }).click();
    await expect(page).toHaveURL('/app/groups');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Class groups');
    await expect(menu).toHaveCount(0);
    await expect(avatar).toBeFocused();
  });

  test('A11Y-N-001 the keyboard opens the avatar’s menu on its first item, and leaves it with Escape', async ({
    page,
  }) => {
    await open(page);
    await appSettled(page);
    const avatar = page.getByRole('button', { name: 'Account menu' });
    // The first press loads the menu, and the second finds it there.
    for (let press = 0; press < 2; press += 1) {
      await avatar.press('Enter');
      await expect(page.getByRole('menuitem', { name: 'Groups' })).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toHaveCount(0);
      await expect(avatar).toBeFocused();
    }
  });

  test('PERF-N-004 on a slow connection a pressed tab says at once that its page is on its way', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    await appSettled(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    const capsule = (name: string) =>
      nav.getByRole('link', { name }).evaluate((link) => getComputedStyle(link).backgroundColor);
    const [chosen, plain] = [await capsule('Home'), await capsule('Tasks')];
    const letAnswerGo = await hold(page, '**/app/tasks?_rsc=*');
    await nav.getByRole('link', { name: 'Tasks' }).click();
    expect([await capsule('Home'), await capsule('Tasks')]).toEqual([plain, chosen]);
    await expect(nav.locator('.ui-spinner')).toBeVisible();
    await expect(page).toHaveURL('/app');
    letAnswerGo();
    await expect(page).toHaveURL('/app/tasks');
    await expect(nav.locator('.ui-spinner')).toHaveCount(0);
    expect([await capsule('Home'), await capsule('Tasks')]).toEqual([plain, chosen]);
  });

  test('A11Y-N-001 on phones the keyboard goes skip link, header, then the bar, with a ring', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    expect(await tabOrder(page, 8)).toEqual([
      'Skip to content',
      'Notifications',
      'Account menu',
      ...PRIMARY,
    ]);
  });

  test('A11Y-N-001 on phones the bar never covers what has the focus (WCAG 2.4.11)', async ({
    page,
  }) => {
    // Low and narrow: most of the page passes behind the bar.
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, 'classes');
    await appSettled(page);
    // As far as the page's last button.
    const names: string[] = [];
    while (!names.at(-1)?.startsWith('Add a subject')) names.push(...(await tabOrder(page, 1)));
    expect(names.filter((name) => name.endsWith('(covered)'))).toEqual([]);
  });

  test('A11Y-N-001 on wide screens the keyboard goes skip link, avatar, then all 11 items, with a ring', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    expect(await tabOrder(page, 13)).toEqual([
      'Skip to content',
      'Account menu',
      ...PRIMARY,
      ...SECONDARY,
    ]);
  });

  test('A11Y-N-001 the skip link jumps over the navigation to the page', async ({ page }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    await page.keyboard.press(nextKey(page));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/u);
  });

  test('9.12 a screen that fails says so inside the shell, and the other tabs still open', async ({
    page,
  }) => {
    // A college in a time zone that no browser knows, so Classes can't work out its date.
    await page.route('**/rest/v1/institutions?*', (route) =>
      answer(route, { timezone: 'Asia/Nowhere', weekend_days: [6, 7], min_attendance_percent: 75 }),
    );
    await page.goto('/app/classes');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Something went wrong');
    await expect(errorAlert(page, 'SYS-900')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(({ id }) => id)).toEqual([]);
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Tasks' })
      .click();
    await expect(page).toHaveURL('/app/tasks');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tasks');
  });

  test('9.12 a screen whose script never arrived opens with "Try again"', async ({ page }) => {
    const scripts = '**/_next/static/chunks/*.js';
    await open(page);
    await appSettled(page);
    await page.route(scripts, (route) => route.abort());
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Classes' })
      .click();
    await expect(errorAlert(page, 'SYS-900')).toBeVisible();
    await page.unroute(scripts);
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classes');
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`the app shell in axe (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });

    for (const [width, size] of [
      ['phones', PHONE],
      ['wide screens', WIDE],
    ] as const) {
      test(`A11Y-N-001 the shell on ${width} has no axe issues`, async ({ page }) => {
        await page.setViewportSize(size);
        await open(page, 'classes');
        await appSettled(page);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
      });
    }
  });
}
