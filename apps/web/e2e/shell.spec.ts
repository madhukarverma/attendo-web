import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// Stage 1 TG10's proof for the app shell (spec 4.3, 9.6, 9.9): the keyboard order, the current
// item, both breakpoints and axe in both themes. The /app pages need a signed-in, onboarded user
// and this job has no Supabase (TG15's journeys bring one), so these run on /e2e/shell, the same
// shell around a placeholder tab, which only the Playwright server turns on (ATTENDO_E2E).

const PHONE = { width: 390, height: 844 };
const WIDE = { width: 1280, height: 800 };
const PRIMARY = ['Home', 'Classes', 'Tasks', 'Focus', 'Stats'];
const SECONDARY = ['Groups', 'Calendar', 'Timetable', 'Friends', 'Notifications', 'Settings'];

async function open(page: Page, tab?: string) {
  const response = await page.goto(tab ? `/e2e/shell?tab=${tab}` : '/e2e/shell');
  expect(response?.status()).toBe(200);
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
      await page.evaluate(() => {
        const focused = document.activeElement;
        if (!focused) return '';
        // A focused navigation item must show the 9.2 ring.
        const ring = getComputedStyle(focused).outlineStyle !== 'none';
        const name = focused.getAttribute('aria-label') ?? focused.textContent.trim();
        return focused.matches('.ui-nav__item, .ui-button') && !ring ? `${name} (no ring)` : name;
      }),
    );
  }
  return names;
}

test.describe('9.6 the app shell', { tag: '@smoke' }, () => {
  test('9.6 phones get the bottom bar with the 5 primary items and the header links', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page, 'classes');
    const nav = page.getByRole('navigation', { name: 'Main' });
    const bar = await nav.boundingBox();
    expect(bar).toMatchObject({ y: PHONE.height - 64, height: 64, width: PHONE.width });
    for (const name of PRIMARY) await expect(nav.getByRole('link', { name })).toBeVisible();
    for (const name of SECONDARY) await expect(nav.getByRole('link', { name })).toBeHidden();
    const header = page.getByRole('banner');
    await expect(header.getByRole('link', { name: 'Notifications' })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Settings' })).toBeVisible();
    // The page ends above the bar.
    const last = await page.getByRole('main').boundingBox();
    expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(PHONE.height);
    // Scroll to the end (mobile WebKit has no mouse wheel, so the page scrolls itself).
    await page.evaluate(() => {
      window.scrollTo(0, document.documentElement.scrollHeight);
    });
    const scrolled = await page.getByRole('main').boundingBox();
    expect((scrolled?.y ?? 0) + (scrolled?.height ?? 0)).toBeLessThanOrEqual(PHONE.height - 64);
  });

  test('9.6 wide screens get the 248 px sidebar with all 11 items, and no header links', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    const nav = page.getByRole('navigation', { name: 'Main' });
    expect(await nav.boundingBox()).toMatchObject({ x: 0, y: 0, width: 248, height: WIDE.height });
    for (const name of [...PRIMARY, ...SECONDARY]) {
      await expect(nav.getByRole('link', { name })).toBeVisible();
    }
    // Notifications and Settings live in the sidebar here, so the header's links are hidden.
    const headerLinks = page.locator('header a');
    await expect(headerLinks).toHaveCount(2);
    for (const link of await headerLinks.all()) await expect(link).toBeHidden();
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
    await open(page, 'settings');
    await expect(page.getByRole('banner').getByRole('link', { name: 'Settings' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  });

  test('A11Y-N-001 on phones the keyboard goes skip link, header, then the bar, with a ring', async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await open(page);
    expect(await tabOrder(page, 8)).toEqual([
      'Skip to content',
      'Notifications',
      'Settings',
      ...PRIMARY,
    ]);
  });

  test('A11Y-N-001 on wide screens the keyboard goes skip link, then all 11 items, with a ring', async ({
    page,
  }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    expect(await tabOrder(page, 12)).toEqual(['Skip to content', ...PRIMARY, ...SECONDARY]);
  });

  test('A11Y-N-001 the skip link jumps over the navigation to the page', async ({ page }) => {
    await page.setViewportSize(WIDE);
    await open(page);
    await page.keyboard.press(nextKey(page));
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/u);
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
        // The sync chip settles first (the made-up user's engine finds no server).
        await expect(page.getByRole('status', { name: 'Sync status' })).not.toBeEmpty();
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
      });
    }
  });
}
