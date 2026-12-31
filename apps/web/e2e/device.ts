import { expect, type Locator, type Page } from '@playwright/test';
import { FIRST_PAGES } from '../src/lib/pwa/kept-pages';
import { atHome } from './journeys';
import { appSettled, watchConsole } from './page-checks';

// What the app keeps on a device to open without a connection (4.8, ADR-0036), and how a page is
// watched while there is none.

/** The names of the browser's caches. */
export function cacheNames(page: Page): Promise<string[]> {
  return page.evaluate(() => caches.keys());
}

/** The copies of pages that this browser keeps, by address: the app's, or the public ones. */
export async function keptPages(page: Page, whose = 'attendo-app-'): Promise<Map<string, string>> {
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

export async function keptAddresses(page: Page): Promise<string[]> {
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
export async function sharedData(page: Page): Promise<SharedData> {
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

/** Home, once this device has all it needs to open the app without a connection. */
export async function opensOffline(page: Page): Promise<void> {
  await atHome(page);
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await expect.poll(() => keptAddresses(page)).toEqual([...FIRST_PAGES].sort());
  // Written a second after it came.
  await expect.poll(() => sharedData(page)).toHaveProperty('college');
  await appSettled(page);
}

/**
 * Collects what the page logs but for what can't be helped without a connection: the browser says
 * of each request that it failed, and Next.js that it opens a link's page afresh instead.
 */
export function watchOffline(page: Page): () => string[] {
  const problems = watchConsole(page);
  const expected = [
    /^error: Failed to load resource: net::ERR_INTERNET_DISCONNECTED$/u,
    /^error: Failed to load resource: WebKit encountered an internal error$/u,
    /^error: Failed to fetch RSC payload for \S+\. Falling back to browser navigation\. /u,
  ];
  return () => problems.filter((line) => !expected.some((one) => one.test(line)));
}

/** The sync chip in the header (4.4.8). */
export function syncStatus(page: Page): Locator {
  return page.getByRole('status', { name: 'Sync status' });
}
