/* eslint-disable no-console -- a temporary diagnosis, removed before the pull request */
import { expect } from '@playwright/test';
import { test } from './connection';
import { opensOffline } from './device';
import { SIGNED_IN, TEST_MORNING } from './journeys';
import { watchConsole } from './page-checks';

test.use({ serviceWorkers: 'allow', storageState: SIGNED_IN });

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: TEST_MORNING });
});

test('zz emergency', async ({ page, connection }) => {
  test.slow();
  await page.goto('/app');
  await opensOffline(page);
  connection.takeWorkerAway();
  await page.addInitScript(() => {
    const say = (what: string) => {
      console.debug(`zz ${what}`);
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      say('controllerchange');
    });
    navigator.serviceWorker
      .getRegistration()
      .then((older) => {
        older?.addEventListener('updatefound', () => {
          say('updatefound');
          const { installing } = older;
          installing?.addEventListener('statechange', () => {
            say(`new one ${installing.state}`);
          });
        });
        return older?.update();
      })
      .catch(() => undefined);
  });
  const started = Date.now();
  const seen: string[] = [];
  const log = (what: string) => seen.push(`${String(Date.now() - started)} ${what}`);
  page.on('requestfinished', (request) =>
    log(
      `finished ${request
        .url()
        .replace(/^https?:\/\/[^/]+/u, '')
        .slice(0, 60)}`,
    ),
  );
  page.on('requestfailed', (request) =>
    log(
      `FAILED ${request.resourceType()} ${request.failure()?.errorText ?? ''} ${request.url().slice(-90)}`,
    ),
  );
  page.on('request', (request) =>
    log(
      `request ${request.resourceType()} ${request.method()} ${request
        .url()
        .replace(/^https?:\/\/[^/]+/u, '')
        .slice(0, 90)}`,
    ),
  );
  page.on('console', (message) => {
    if (message.type() !== 'log')
      log(`console ${message.type()} ${message.text()} @ ${message.location().url.slice(-90)}`);
  });
  const problems = watchConsole(page);
  await page.goto('/app/classes');
  log('loaded');
  const left = () =>
    page.evaluate(async () => {
      const workers = await navigator.serviceWorker.getRegistrations();
      return [...workers.map(({ scope }) => scope), ...(await caches.keys())];
    });
  await expect.poll(left, { timeout: 15_000 }).toEqual([]);
  log('gone');
  await page.goto('/help');
  log('help');
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  if (problems.length > 0)
    process.stdout.write(`ZZ ${JSON.stringify({ seen, problems }, null, 1)}\n`);
  expect(problems).toEqual([]);
});
