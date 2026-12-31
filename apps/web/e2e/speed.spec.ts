import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { opensOffline, syncStatus } from './device';
import { MARKED_WEEK, signInOnboarded, studentFor, TEST_MORNING } from './journeys';
import { otherDevice, type NamedClass } from './other-device';

// How soon a later visit shows what the device has (PERF-N-005), on a phone in the middle of the
// range: this computer, slowed down. Beside other tests the times would say more about the computer,
// so `test:e2e` leaves this file out and the nightly Lighthouse job runs it alone (`test:speed`).
// The student marks a week first, and has a full timetable. The visits are on a Tuesday morning, in
// the day's first class, and far enough apart that each also asks the server for what is shared (the
// term, the college's events), as a student's do. Lighthouse then opens /app and /app/classes with
// their session, on a device that is new (scripts/lighthouse-signed-in.mjs), and on the day it
// really is.

// A trace would be recorded while the time runs.
test.use({ serviceWorkers: 'allow', trace: 'off' });

/** What Lighthouse takes too, unless it's told otherwise. */
const CPU_SLOWDOWN = 4;
const VISITS = 5;
/** After a minute what is shared counts as old (`staleTime` in lib/sync/query-client.ts). */
const APART_MS = 2 * 60_000;
const LIMIT_MS = 1000;

/** Monday to Friday. The student misses one of each day's 7 classes, another subject each day. */
const WEEK = ['2026-09-07', '2026-09-08', '2026-09-09', '2026-09-10', '2026-09-11'];

const [DLCO, DSA, MATHS, OS, PYTHON] = [
  'Digital Logic and Computer Organization',
  'Data Structures and Applications',
  'Mathematical Foundations of Computer Applications',
  'Operating Systems',
  'Problem Solving and Programming',
];
/** Each theory course of Semester I as often a week as it has credits: Monday to Friday, from 9:00. */
const LECTURES = [
  [DSA, OS, MATHS, PYTHON],
  [DLCO, MATHS, OS],
  [DSA, PYTHON, OS, MATHS],
  [DLCO, DSA, PYTHON],
  [OS, MATHS, DLCO],
];
const TIMETABLE: NamedClass[] = [
  ...LECTURES.flatMap((day, index) =>
    day.map((subject, hour): NamedClass => {
      const starts = String(9 + hour).padStart(2, '0');
      return [subject, index + 1, `${starts}:00`, `${starts}:50`];
    }),
  ),
  ['Problem Solving Lab using Python', 2, '13:30', '16:00'],
  ['Data Structures Lab using C', 4, '13:30', '16:00'],
];

/**
 * What each page then says: 30 of all 35 classes attended, and 4 of 5 in the day's first subject;
 * and what it makes of the timetable, the class that is on or how many subjects it folds.
 */
const SHOWN = {
  '/app': ['86%', 'Now: DLCO, until 9:50 AM'],
  '/app/classes': ['80%', "Not on today's timetable (3)"],
} as const;

/**
 * It is this time when the page opens. Playwright's own clock would also stand in for the page's
 * timers, frames and marks, which are the browser's here.
 */
async function opensAt(page: Page, time: number): Promise<void> {
  await page.addInitScript((opening) => {
    const ahead = opening - Date.now();
    window.Date = new Proxy(Date, {
      construct: (real, given: [] | [number]) =>
        given.length === 0 ? new real(real.now() + ahead) : new real(...given),
      get: (real, name): unknown =>
        name === 'now' ? () => real.now() + ahead : Reflect.get(real, name),
    });
  }, time);
}

/** The milliseconds from opening a page in a new tab until it has painted all these words. */
async function untilShown(
  context: BrowserContext,
  address: string,
  words: readonly string[],
  opening: number,
): Promise<number> {
  const visit = await context.newPage();
  await opensAt(visit, opening);
  const phone = await context.newCDPSession(visit);
  await phone.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN });
  await visit.addInitScript((awaited) => {
    const watcher = new MutationObserver(() => {
      const text = document.querySelector('main')?.textContent ?? '';
      if (!awaited.every((one) => text.includes(one))) return;
      watcher.disconnect();
      requestAnimationFrame(() => setTimeout(() => performance.mark('shown')));
    });
    watcher.observe(document, { childList: true, characterData: true, subtree: true });
  }, words);
  await visit.goto(address);
  const shown = await visit.waitForFunction(
    () => performance.getEntriesByName('shown')[0]?.startTime,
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
    const student = studentFor('speed', testInfo.project.name);
    let time = TEST_MORNING.getTime();
    await opensAt(page, time);
    await signInOnboarded(page, student);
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
    const { addClasses } = await otherDevice(student);
    await addClasses(TIMETABLE);
    await page.goto('/app');
    await expect(page.getByRole('region', { name: 'Next class' })).toContainText(SHOWN['/app'][1]);
    await context.storageState({ path: MARKED_WEEK });
    // The student comes back to no open tab: the visit's own starts the sync, too (4.4.7).
    await page.close();

    for (const [address, words] of Object.entries(SHOWN)) {
      const times: number[] = [];
      while (times.length < VISITS) {
        time += APART_MS;
        times.push(await untilShown(context, address, words, time));
      }
      process.stdout.write(`${address} shows its numbers after ${times.join(', ')} ms\n`);
      const median = times.sort((a, b) => a - b)[Math.floor(VISITS / 2)];
      expect.soft(median, address).toBeLessThanOrEqual(LIMIT_MS);
    }
  },
);
