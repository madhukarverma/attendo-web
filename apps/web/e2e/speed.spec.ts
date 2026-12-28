import { expect, test, type BrowserContext } from '@playwright/test';
import { opensOffline, syncStatus } from './device';
import { MARKED_WEEK, signInOnboarded, studentFor } from './journeys';

// How soon a later visit shows what the device has (PERF-N-005), on the phone that Lighthouse
// plays: this computer, slowed down. Beside other tests the times would say more about the computer,
// so `test:e2e` leaves this file out and the nightly Lighthouse job runs it alone (`test:speed`).
// The student marks a week first. Lighthouse then opens /app and /app/classes with their session,
// on a device that is new (scripts/lighthouse-signed-in.mjs).

test.use({ serviceWorkers: 'allow' });

/** Lighthouse's own, for a phone in the middle of the range. */
const CPU_SLOWDOWN = 4;
const VISITS = 5;
const LIMIT_MS = 1000;

/** Monday to Friday. */
const WEEK = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11'];

/** The milliseconds from opening a page in a new tab until it has painted a percentage. */
async function untilNumbers(context: BrowserContext, address: string): Promise<number> {
  const visit = await context.newPage();
  const phone = await context.newCDPSession(visit);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  await visit.addInitScript(() => {
    const watcher = new MutationObserver(() => {
      if (!/\d%/u.test(document.querySelector('main')?.textContent ?? '')) return;
      watcher.disconnect();
      requestAnimationFrame(() => setTimeout(() => performance.mark('numbers')));
    });
    watcher.observe(document, { childList: true, characterData: true, subtree: true });
  });
  await visit.goto(address);
  const shown = await visit.waitForFunction(
    () => performance.getEntriesByName('numbers')[0]?.startTime,
  );
  const time = await shown.jsonValue();
  await visit.close();
  return Math.round(time ?? Infinity);
}

test(
  'PERF-N-005 a later visit to Home and Classes shows their numbers within a second',
  { tag: '@speed' },
  async ({ page, context }, testInfo) => {
    test.slow();
    await signInOnboarded(page, studentFor('speed', testInfo.project.name));
    await opensOffline(page);
    for (const [missed, day] of WEEK.entries()) {
      await page.goto(`/app/classes?date=${day}`);
      await expect(page.getByRole('button', { name: 'Present', exact: true })).toHaveCount(7);
      const cards = page.getByRole('main').getByRole('listitem');
      for (const [index, subject] of (await cards.all()).entries()) {
        const status = index === missed ? 'Absent' : 'Present';
        await subject.getByRole('button', { name: status, exact: true }).click();
      }
      await expect(syncStatus(page)).toHaveText('Saved');
    }
    await context.storageState({ path: MARKED_WEEK });

    for (const address of ['/app', '/app/classes']) {
      const times: number[] = [];
      while (times.length < VISITS) times.push(await untilNumbers(context, address));
      process.stdout.write(`${address} shows its numbers after ${times.join(', ')} ms\n`);
      const median = times.sort((a, b) => a - b)[Math.floor(VISITS / 2)];
      expect.soft(median, address).toBeLessThanOrEqual(LIMIT_MS);
    }
  },
);
