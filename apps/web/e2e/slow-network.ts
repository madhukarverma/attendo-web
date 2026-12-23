import type { Page } from '@playwright/test';

// A slow connection, as on a crowded hostel network: the page shows, and its scripts are still on
// their way while the student types and presses.

/** Keeps the requests to `url` waiting until the test calls what this returns. */
export async function hold(page: Page, url: string): Promise<() => void> {
  let letGo: () => void = () => undefined;
  const wait = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route(url, async (route) => {
    await wait;
    await route.fallback();
  });
  return letGo;
}

/** Opens a page whose scripts wait until the test calls what this returns. */
export async function openWithoutScripts(page: Page, path: string): Promise<() => void> {
  const letScriptsGo = await hold(page, '**/_next/static/**/*.js*');
  // Not until its load event, which waits for the scripts too.
  await page.goto(path, { waitUntil: 'commit' });
  return letScriptsGo;
}
