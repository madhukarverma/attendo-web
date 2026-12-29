import { expect, test, type Locator, type Page } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { syncStatus } from './device';
import {
  chooseSemesterOne,
  finishOnboarding,
  mark,
  signIn,
  studentFor,
  TEST_MORNING,
} from './journeys';
import { appSettled } from './page-checks';

// Takes the landing page's pictures of the app (10.1), in both themes: a seeded student adds their
// subjects, marks a month of classes and goes offline. It checks nothing, so no other command runs
// it (playwright.config.ts): `pnpm --filter @attendo/web landing:pictures` does, against a fresh
// local database, once a screen that they show looks different. The words that say what is on them
// are in en.json (publicSite.home, each `picture`).

const PICTURES = path.join(import.meta.dirname, '../src/features/public-site/pictures');

/** A narrow phone. */
const WIDTH = 360;
/** Twice the pixels, which phones and most laptops have. */
const PIXELS = 2;

/** By Tuesday, 15 September DLCO is safe, and DS Lab isn't. Only DLCO has been marked that day. */
const MARKED = [
  {
    subject: 'DLCO',
    as: 'Present',
    days: [
      '08-14',
      '08-17',
      '08-19',
      '08-21',
      '08-26',
      '08-28',
      '08-31',
      '09-02',
      '09-07',
      '09-09',
    ],
  },
  { subject: 'DLCO', as: 'Absent', days: ['08-24', '09-04'] },
  { subject: 'DS Lab', as: 'Present', days: ['08-18', '09-01', '09-10'] },
  { subject: 'DS Lab', as: 'Absent', days: ['08-25', '09-08'] },
  { subject: 'DSA', as: 'Present', days: ['08-20', '08-27', '09-03', '09-10'] },
  { subject: 'DLCO', as: 'Present', days: ['09-11', '09-14', '09-15'] },
] as const;

/** What stands in for a picture until it has loaded: itself, some pixels wide. */
const blurred: Record<string, string> = {};

/** The screen's whole width from `top` down, compressed (PERF-N-006). */
async function take(page: Page, name: string, top: number, height: number): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const picture = sharp(
      await page.screenshot({
        clip: { x: 0, y: top, width: WIDTH, height },
        animations: 'disabled',
      }),
    );
    const file = `${name}-${colorScheme}`;
    await picture
      .clone()
      .avif({ quality: 60 })
      .toFile(path.join(PICTURES, `${file}.avif`));
    const small = await picture.clone().resize(8).webp().toBuffer();
    blurred[file] = `data:image/webp;base64,${small.toString('base64')}`;
  }
}

interface Place {
  y: number;
  height: number;
}

async function placeOf(part: Locator): Promise<Place> {
  const box = await part.boundingBox();
  if (box === null) throw new Error('Not on the screen.');
  return box;
}

/** What a step shows: a piece of the screen, from a little above this part of it. */
async function takeStep(page: Page, name: string, { y }: Place): Promise<void> {
  await take(page, name, y - 16, 290);
}

test.use({ viewport: { width: WIDTH, height: 780 }, deviceScaleFactor: PIXELS });

test('10.1 the landing page’s pictures', async ({ page, context }) => {
  test.slow();
  await page.clock.install({ time: TEST_MORNING });
  await signIn(page, studentFor('speed', 'pixel-7'));
  await chooseSemesterOne(page);
  await takeStep(page, 'subjects', await placeOf(page.getByText('Courses this semester')));
  await finishOnboarding(page);

  for (const { subject, as, days } of MARKED) {
    for (const day of days) {
      await page.goto(`/app/classes?date=2026-${day}`);
      await mark(page, subject, as).click();
      await expect(page.getByText(/^Marked /u)).toBeVisible();
    }
  }
  await expect(syncStatus(page)).toHaveText('Saved');
  await page.goto('/app/classes');
  await appSettled(page);
  await take(page, 'classes', 0, 780);

  await page.getByRole('main').getByRole('link', { name: /DLCO/u }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('DLCO');
  await appSettled(page);
  await takeStep(page, 'subject', await placeOf(page.locator('main .ui-card').first()));

  // Lower, so that the card is too, and its buttons are on the picture.
  await page.setViewportSize({ width: WIDTH, height: 660 });
  await page.goto('/app/classes?mode=swipe');
  const front = page.locator('.ui-swipe__card--front');
  await expect(front).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  const card = await placeOf(front);
  await front.hover();
  await page.mouse.down();
  await page.mouse.move(WIDTH / 2 + 80, card.y + card.height / 2, { steps: 5 });
  await takeStep(page, 'swipe', card);

  await page.setViewportSize({ width: WIDTH, height: 780 });
  await page.goto('/app/classes');
  await appSettled(page);
  await context.setOffline(true);
  await mark(page, 'DSA', 'Present').click();
  await expect(syncStatus(page)).toHaveText('Offline, changes saved on this device');
  await page.evaluate(() => {
    window.scrollTo(0, 0);
  });
  await take(page, 'offline', 0, 520);

  await writeFile(path.join(PICTURES, 'blurred.json'), `${JSON.stringify(blurred, null, 2)}\n`);
});
