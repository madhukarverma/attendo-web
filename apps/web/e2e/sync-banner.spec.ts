import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import { holdMadeUpSession, SYNC_CALLS } from './made-up-student';

// The banner under the app's header (spec 4.4.5, 4.4.9): what keeps a student's changes on this
// device until they do something about it. On /e2e/settings, for its made-up student.

async function open(page: Page) {
  await holdMadeUpSession(page);
  await page.goto('/e2e/settings?section=appearance');
}

/** Answers a sync call as the server would; to a pull, that there is nothing new. */
function answer(route: Route, json: unknown = { rows: [], max_seq: 0 }) {
  return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json });
}

/** Not Next.js's route announcer, which is an alert too. */
function banner(page: Page, code: string) {
  return page.getByRole('alert').filter({ hasText: code });
}

test.describe('4.4.5 the sync banner', { tag: '@smoke' }, () => {
  test('SYNC-202 A11Y-N-001 a session the server refuses: the way back to signing in', async ({
    page,
  }) => {
    // This time the server is asked, and refuses the made-up token.
    await page.route(SYNC_CALLS, (route) => route.continue());
    await open(page);
    const expired = banner(page, 'SYNC-202');
    await expect(expired).toContainText('Your session expired. Sign in again to sync. (SYNC-202)');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
    }
    await expired.getByRole('link', { name: 'Sign in' }).click();
    const next = encodeURIComponent('/app/settings/appearance?section=appearance');
    await expect(page).toHaveURL(`/sign-in?next=${next}`);
  });

  test('SYNC-202 is over in every tab once the student has signed in again in a new one', async ({
    page,
    context,
  }) => {
    let signedInAgain = false;
    await page.route(SYNC_CALLS, (route) => (signedInAgain ? answer(route) : route.continue()));
    await open(page);
    await expect(banner(page, 'SYNC-202')).toBeVisible();
    // The first tab still runs sync for both (4.4.7).
    signedInAgain = true;
    const second = await context.newPage();
    await second.goto('/e2e/settings?section=appearance');
    await expect(second.getByRole('status', { name: 'Sync status' })).toHaveText('Saved');
    await expect(banner(second, 'SYNC-202')).toHaveCount(0);
    await expect(banner(page, 'SYNC-202')).toHaveCount(0);
  });

  test('SYNC-204 a change refused five times is set aside, until Retry sends it again', async ({
    page,
  }) => {
    let status = 'rejected';
    let pushes = 0;
    await page.route(SYNC_CALLS, async (route) => {
      const sent = route.request().postDataJSON() as { ops?: { opId: string }[] };
      if (sent.ops !== undefined) pushes += 1;
      await answer(
        route,
        sent.ops?.map(({ opId }) => ({ opId, status, code: 'SYNC-203' })),
      );
    });
    await open(page);
    const chip = page.getByRole('status', { name: 'Sync status' });
    await expect(chip).toHaveText('Saved');
    await page.getByText('Dark', { exact: true }).click();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await expect.poll(() => pushes).toBe(attempt);
      // Coming back to the page syncs again (4.4.7).
      if (attempt < 5) await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    }
    const refused = banner(page, 'SYNC-204');
    await expect(refused).toContainText(
      "Some changes couldn't sync after several tries. (SYNC-204)",
    );
    await expect(chip).toHaveText('Sync problem (SYNC-204)');

    status = 'applied';
    await refused.getByRole('button', { name: 'Retry' }).click();
    await expect(refused).toHaveCount(0);
    await expect(chip).toHaveText('Saved');
    expect(pushes).toBe(6);
  });
});
