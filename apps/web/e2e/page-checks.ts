import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

// The checks every page in 4.3 gets (A11Y-N-001, PUB-N-012): it answers at its own address with
// one h1, no console errors and no serious or critical axe issues. The tests of single screens
// go further and allow no axe issue at all.

/** Collects console errors and uncaught exceptions while a test runs. */
export function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** The serious and critical axe issues on the page as it is now. */
export async function seriousAxeIssues(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations
    .filter(({ impact }) => impact === 'serious' || impact === 'critical')
    .map(({ id, help, nodes }) => `${id}: ${help} (${String(nodes.length)})`);
}

/**
 * Opens `path` and checks the page: a 200 that stays at that address, one h1, no serious axe
 * issues and no console errors. `ready` waits for whatever the page settles first.
 */
export async function expectSoundPage(
  page: Page,
  path: string,
  ready?: () => Promise<void>,
): Promise<void> {
  const errors = watchErrors(page);
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(path);
  await expect(page.locator('h1')).toHaveCount(1);
  await ready?.();
  expect(await seriousAxeIssues(page)).toEqual([]);
  expect(errors).toEqual([]);
}
