import { expect, test } from '@playwright/test';
import { open } from './story';

// Toasts that share a slot (9.6), as marking uses them (8.4): one at a time, each for 5 seconds.

test('9.6 a toast takes the place of its slot’s last one, for 5 seconds of its own', async ({
  page,
}) => {
  await page.clock.install();
  await open(page, 'components-toast--one-slot');
  // From here on time passes only when the test says so.
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
  const toasts = page.locator('[data-sonner-toast]');
  const press = async (name: string) => {
    await page.getByRole('button', { name }).click();
    await page.clock.runFor(100);
  };

  await press('Mark');
  await expect(toasts).toHaveText(['Marked 1']);
  await page.clock.runFor(4_000);
  await press('Mark');
  await expect(toasts).toHaveText(['Marked 2']);
  // By now the first one's time is long up.
  await page.clock.runFor(4_500);
  await expect(toasts).toHaveText(['Marked 2']);
  await expect(toasts).toHaveAttribute('data-removed', 'false');

  // One that comes while the last is on its way out isn't lost with it.
  await page.clock.runFor(500);
  await expect(toasts).toHaveAttribute('data-removed', 'true');
  await press('Mark');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveText(['Marked 3']);

  await press('Leave');
  await page.clock.runFor(1_000);
  await expect(toasts).toHaveCount(0);
});
