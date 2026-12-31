import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { E2E_USER } from '../src/app/e2e/settings/e2e-user';
import { endMadeUpSession, holdMadeUpSession, MADE_UP_DATABASE } from './made-up-student';
import { answer, appSettled, deviceDatabases, errorAlert } from './page-checks';

// Stage 1 TG12's proof for Settings (SET-F-010, SET-F-030, AUTH-F-006, spec 4.4.9): theme and
// motion apply at once and are kept over a reload, set before the first paint; reduced motion
// shows None unless Apple was picked; sign-out warns about changes that haven't synced, then
// leaves nothing of the user on the device. These run on /e2e/settings, the same screens inside
// the app shell, for a made-up student whose pushes no server takes (only the Playwright server
// turns it on).

async function open(page: Page, section?: 'appearance' | 'account') {
  await holdMadeUpSession(page);
  // The server has nothing of theirs: the first pull says so, and their settings may be changed.
  await page.context().route('**/rest/v1/rpc/sync_pull', (route) => answer(route));
  const response = await page.goto(section ? `/e2e/settings?section=${section}` : '/e2e/settings');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
}

function html(page: Page) {
  return page.locator('html');
}

/** Waits until the device database holds a preferences row (the save has landed). */
async function savedOnDevice(page: Page, field: 'theme' | 'motion_mode', value: string) {
  await expect
    .poll(() =>
      page.evaluate(
        ([name, user, key]) =>
          new Promise<string | null>((resolve) => {
            const request = indexedDB.open(name);
            request.onsuccess = () => {
              const db = request.result;
              if (!db.objectStoreNames.contains('user_preferences')) {
                db.close();
                resolve(null);
                return;
              }
              const get = db
                .transaction('user_preferences')
                .objectStore('user_preferences')
                .get(user);
              get.onsuccess = () => {
                db.close();
                const row = get.result as Record<string, string> | undefined;
                resolve(row?.[key] ?? null);
              };
            };
            request.onerror = () => {
              resolve(null);
            };
          }),
        [MADE_UP_DATABASE, E2E_USER, field] as const,
      ),
    )
    .toBe(value);
}

test.describe('8.12 Settings', { tag: '@smoke' }, () => {
  test('SET-F-010 a theme applies at once and is kept, before the first paint', async ({
    page,
  }) => {
    await open(page, 'appearance');
    await expect(page.getByRole('radio', { name: 'Match device' })).toBeChecked();
    await expect(html(page)).not.toHaveAttribute('data-theme');
    await page.getByText('Dark', { exact: true }).click();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await savedOnDevice(page, 'theme', 'dark');

    await page.reload();
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');

    // Without the app's own scripts only the pre-paint script can set it: no flash of Light.
    await page.route('**/_next/static/chunks/**', (route) => route.abort());
    await page.reload();
    await expect(html(page)).toHaveAttribute('data-theme', 'dark');
    await page.unroute('**/_next/static/chunks/**');

    await page.reload();
    await page.getByText('Match device', { exact: true }).click();
    await expect(html(page)).not.toHaveAttribute('data-theme');
  });

  test('SET-F-030 reduced motion shows None unless Apple was picked, and Apple is kept', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'appearance');
    await expect(page.getByRole('radio', { name: 'None' })).toBeChecked();
    await expect(page.locator('.ui-motion-root')).toHaveAttribute('data-motion', 'none');
    await expect(
      page.getByText('This device asks for reduced motion, so None is the default here.'),
    ).toBeVisible();

    await page.getByText('Apple', { exact: true }).click();
    await expect(page.locator('.ui-motion-root')).toHaveAttribute('data-motion', 'apple');
    await savedOnDevice(page, 'motion_mode', 'apple');
    await page.reload();
    await expect(page.getByRole('radio', { name: 'Apple' })).toBeChecked();
    await expect(html(page)).toHaveAttribute('data-motion', 'apple');
    await expect(page.locator('.ui-motion-root')).toHaveAttribute('data-motion', 'apple');

    await page.getByText('None', { exact: true }).click();
    await expect(page.locator('.ui-motion-root')).toHaveAttribute('data-motion', 'none');
    await savedOnDevice(page, 'motion_mode', 'none');
  });

  test('4.4.9 a page whose session ended while it was open still saves; without one it leaves', async ({
    page,
  }) => {
    await open(page, 'appearance');
    await expect(page.getByRole('radio', { name: 'Dark' })).toBeVisible();
    await endMadeUpSession(page);
    await page.getByText('Dark', { exact: true }).click();
    await savedOnDevice(page, 'theme', 'dark');

    await page.reload();
    await expect(page).toHaveURL('/sign-in?next=%2Fe2e%2Fsettings%3Fsection%3Dappearance');
  });

  test('AUTH-F-006 sign-out warns about a change not synced yet (SYNC-205), then forgets the device', async ({
    page,
  }) => {
    await open(page, 'appearance');
    await page.getByText('Dark', { exact: true }).click();
    await savedOnDevice(page, 'theme', 'dark');

    await open(page, 'account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    const warning = errorAlert(page, 'SYNC-205');
    await expect(warning).toContainText("You have changes that haven't synced yet. (SYNC-205)");
    await expect(warning).toContainText('1 change on this device will be lost.');
    await page.getByRole('button', { name: 'Sign out anyway' }).click();

    await expect(page).toHaveURL(/\/sign-in$/u);
    await expect(html(page)).not.toHaveAttribute('data-theme');
    expect(await page.evaluate(() => localStorage.getItem('attendo-appearance'))).toBeNull();
    expect(await deviceDatabases(page)).not.toContain(MADE_UP_DATABASE);
  });

  test('AUTH-F-006 SYNC-205 A11Y-N-001 so does the avatar’s menu, under the header of any page', async ({
    page,
  }) => {
    await open(page, 'appearance');
    await page.getByText('Dark', { exact: true }).click();
    await savedOnDevice(page, 'theme', 'dark');
    const avatar = page.getByRole('button', { name: 'Account menu' });
    const signOut = async () => {
      await avatar.click();
      await page.getByRole('menuitem', { name: 'Sign out' }).click();
    };
    await signOut();
    const warning = errorAlert(page, 'SYNC-205');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await expect(warning).toBeFocused();
    for (const theme of ['dark', 'light'] as const) {
      await page.evaluate((choice) => {
        document.documentElement.dataset.theme = choice;
      }, theme);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    }
    await page.getByRole('button', { name: 'Keep me signed in' }).click();
    await expect(warning).toHaveCount(0);
    await expect(avatar).toBeFocused();
    await signOut();
    await page.getByRole('button', { name: 'Sign out anyway' }).click();
    await expect(page).toHaveURL(/\/sign-in$/u);
    expect(await deviceDatabases(page)).not.toContain(MADE_UP_DATABASE);
  });

  test('AUTH-F-006 signing out in one tab sends the other tabs to sign-in, and the data stays gone', async ({
    context,
    page,
  }) => {
    const other = await context.newPage();
    await open(other, 'appearance');
    await open(page, 'account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(/\/sign-in$/u);
    await expect(other).toHaveURL(/\/sign-in$/u);
    // Gone, and nothing opens it again.
    for (let check = 0; check < 5; check += 1) {
      expect(await deviceDatabases(page)).not.toContain(MADE_UP_DATABASE);
      await page.waitForTimeout(200);
    }
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`Settings in axe (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });

    for (const section of [undefined, 'appearance', 'account'] as const) {
      test(`A11Y-N-001 ${section ?? 'the list'} has no axe issues`, async ({ page }) => {
        await open(page, section);
        await appSettled(page);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
      });
    }
  });
}
