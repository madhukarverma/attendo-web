import { expect, test, type BrowserContext } from '@playwright/test';
import { opensOffline, syncStatus } from './device';
import { MARKED_WEEK, signInOnboarded, studentFor } from './journeys';

// How soon a later visit shows what the device has (PERF-N-005), on a phone in the middle of the
// range: this computer, slowed down. Beside other tests the times would say more about the computer,
// so `test:e2e` leaves this file out and the nightly Lighthouse job runs it alone (`test:speed`).
// The student marks a week first. Lighthouse then opens /app and /app/classes with their session,
// on a device that is new (scripts/lighthouse-signed-in.mjs).

// A trace would be recorded while the time runs.
test.use({ serviceWorkers: 'allow', trace: 'off' });

/** What Lighthouse takes too, unless it's told otherwise. */
const CPU_SLOWDOWN = 4;
const VISITS = 5;
const LIMIT_MS = 1000;

/** Monday to Friday. The student misses one of each day's 7 classes, another subject each day. */
const WEEK = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11'];
/** What each page then says: 30 of all 35 classes attended, and 4 of 5 in the first subject. */
const NUMBERS = { '/app': '86%', '/app/classes': '80%' };

/** The milliseconds from opening a page in a new tab until it has painted the student's number. */
async function untilNumbers(
  context: BrowserContext,
  address: string,
  number: string,
): Promise<number> {
  const visit = await context.newPage();
  const phone = await context.newCDPSession(visit);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  await visit.addInitScript((awaited) => {
    const watcher = new MutationObserver(() => {
      if (!document.querySelector('main')?.textContent.includes(awaited)) return;
      watcher.disconnect();
      requestAnimationFrame(() => setTimeout(() => performance.mark('numbers')));
    });
    watcher.observe(document, { childList: true, characterData: true, subtree: true });
  }, number);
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
        // The day's first message, coming up under the next press, would take that.
        await expect(page.getByText(/^Marked /u)).toBeVisible();
      }
      await expect(syncStatus(page)).toHaveText('Saved');
    }
    await context.storageState({ path: MARKED_WEEK });
    // The student comes back to no open tab: the visit's own starts the sync, too (4.4.7).
    await page.close();

    for (const [address, number] of Object.entries(NUMBERS)) {
      const times: number[] = [];
      while (times.length < VISITS) times.push(await untilNumbers(context, address, number));
      process.stdout.write(`${address} shows its numbers after ${times.join(', ')} ms\n`);
      const median = times.sort((a, b) => a - b)[Math.floor(VISITS / 2)];
      expect.soft(median, address).toBeLessThanOrEqual(LIMIT_MS);
    }
  },
);
