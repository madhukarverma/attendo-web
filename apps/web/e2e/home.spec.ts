import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { syncStatus } from './device';
import { atHome, SIGNED_IN, TEST_MORNING } from './journeys';
import { SYNC_CALLS } from './made-up-student';
import { answer, appSettled, layoutShift, mainContent, seriousAxeIssues } from './page-checks';
import { openWithoutScripts } from './slow-network';

// Home's cards (spec 8.3) in a browser: what they say as a Tuesday of Semester I goes by, that the
// page around them keeps still, and "Edit Home". The student is the one that other tests look at,
// so the real server never hears what this file adds and changes. How a change gets from one device
// to another through that server is integration/home.test.ts's.

test.use({ storageState: SIGNED_IN });

type Row = Record<string, unknown>;
interface Pulled {
  table: string;
  row: Row;
}

/**
 * The student's server as their devices see it here: the real one's rows, two classes on Tuesday,
 * an exam of their own the day after, and whatever these devices push.
 */
function tuesdaysServer() {
  const pushed = new Map<unknown, Pulled>();
  function own({ row: { name, id: subject_id, ...row } }: Pulled): Pulled[] {
    const { user_id, client_updated_at, updated_at, sync_seq } = row;
    const stamps = { user_id, client_updated_at, updated_at, sync_seq, deleted_at: null };
    const tuesday = (starts_at: string, ends_at: string, room: string | null) => ({
      table: 'timetable_slots',
      row: { ...stamps, id: crypto.randomUUID(), subject_id, weekday: 2, starts_at, ends_at, room },
    });
    if (name === 'Data Structures and Applications') return [tuesday('09:00', '09:50', 'B201')];
    if (name !== 'Operating Systems') return [];
    const day = '2026-09-16';
    const quiz = { kind: 'exam', title: 'OS quiz', note: null, starts_on: day, ends_on: day };
    return [
      tuesday('10:00', '10:50', null),
      { table: 'personal_events', row: { ...stamps, id: crypto.randomUUID(), ...quiz } },
    ];
  }
  return async (context: BrowserContext) => {
    await context.route(SYNC_CALLS, async (route) => {
      const { ops } = route.request().postDataJSON() as { ops?: (Pulled & { opId: string })[] };
      if (ops !== undefined) {
        for (const { table, row } of ops) pushed.set(row.id, { table, row });
        await answer(
          route,
          ops.map(({ opId }) => ({ opId, status: 'applied' })),
        );
        return;
      }
      // A page that has left meanwhile takes its request with it.
      const pull = (await route
        .fetch()
        .then((response) => response.json())
        .catch(() => null)) as { rows: Pulled[]; max_seq: number } | null;
      if (pull === null) return;
      const more = pull.rows.filter(({ table }) => table === 'subjects').flatMap(own);
      await answer(route, { ...pull, rows: [...pull.rows, ...more, ...pushed.values()] });
    });
  };
}

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

/** Which of Home's cards can be seen, in reading order. */
function cards(page: Page): Promise<(string | null)[]> {
  return page
    .getByRole('main')
    .getByRole('heading', { level: 2 })
    .evaluateAll((titles) =>
      titles
        .map((title) => ({ name: title.textContent, box: title.getBoundingClientRect() }))
        .sort((a, b) => a.box.top - b.box.top || a.box.left - b.box.left)
        .map(({ name }) => name),
    );
}

test.describe('8.3 Home’s cards', { tag: '@smoke' }, () => {
  test('HOME-F-002 5.4 PERF-N-001 the next class as the morning goes by, and the exams, without a jump', async ({
    page,
    context,
    browserName,
  }) => {
    await tuesdaysServer()(context);
    await page.clock.install({ time: TEST_MORNING });
    // The first visit has nothing on the device, the second one all of it.
    for (let visit = 1; visit <= 2; visit += 1) {
      await page.goto('/app');
      await atHome(page);
      await expect(region(page, 'Next class')).toContainText('Now: DSA, B201, until 9:50 AM');
      await appSettled(page);
      expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);
      // PERF-N-002: the cards come late, and none becomes Home's main content.
      if (browserName === 'chromium') expect(await mainContent(page)).toBe('0%');
    }
    const exams = region(page, 'Exams').getByRole('listitem');
    await expect(exams).toHaveText([
      /^ExamTomorrowOS quizWed, 16 Sept?$/u,
      /^ExamTomorrow1st AssessmentWed, 16 Sept? to Fri, 18 Sept?$/u,
    ]);
    expect(await seriousAxeIssues(page)).toEqual([]);

    await page.clock.fastForward('00:51:00');
    await expect(region(page, 'Next class')).toContainText('Next: OS at 10:00 AM');
    await page.clock.fastForward('01:00:00');
    await expect(region(page, 'Next class')).toContainText('No more classes today');
    await expect(
      region(page, 'Next class').getByRole('link', { name: 'Open timetable' }),
    ).toHaveAttribute('href', '/app/timetable');
  });

  test('HOME-F-002 a card hidden and one moved in "Edit Home" stay so, here and on another device, and never show first', async ({
    page,
    context,
    browser,
  }) => {
    const serve = tuesdaysServer();
    await serve(context);
    await page.clock.install({ time: TEST_MORNING });
    await page.goto('/app');
    const open = page.getByRole('button', { name: 'Edit Home' });
    await open.click();
    const sheet = page.getByRole('dialog', { name: 'Edit Home' });
    await sheet.getByRole('checkbox', { name: 'Show Exams' }).click();
    const up = sheet.getByRole('button', { name: 'Move Next class up' });
    await up.press('Enter');
    await expect(up).toBeFocused();
    await expect(sheet.getByRole('listitem')).toContainText(['Next class', 'Attendance', 'Exams']);
    expect(await seriousAxeIssues(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(open).toBeFocused();
    expect(await cards(page)).toEqual(['Next class', 'Attendance']);
    await expect(syncStatus(page)).toHaveText('Saved');

    // Before any script of the app has run, Home is already the student's.
    const letScriptsGo = await openWithoutScripts(page, '/app');
    await expect(region(page, 'Next class')).toBeVisible();
    expect(await cards(page)).toEqual(['Next class', 'Attendance']);
    letScriptsGo();
    await atHome(page);
    await appSettled(page);
    expect(await cards(page)).toEqual(['Next class', 'Attendance']);

    // Signed in there too, with nothing else on it yet.
    const cookies = await context.cookies();
    const other = await browser.newContext({ storageState: { cookies, origins: [] } });
    await serve(other);
    const phone = await other.newPage();
    await phone.clock.install({ time: TEST_MORNING });
    // Every card that can be seen there, from the first frame on.
    await phone.addInitScript(() => {
      const seen = new Set<string>();
      Object.assign(window, { seen });
      const look = () => {
        for (const title of document.querySelectorAll('main h2')) {
          if (title.checkVisibility({ visibilityProperty: true })) seen.add(title.textContent);
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await phone.goto('/app');
    await atHome(phone);
    await expect(phone.getByRole('button', { name: 'Edit Home' })).toBeVisible();
    await appSettled(phone);
    expect(await cards(phone)).toEqual(['Next class', 'Attendance']);
    const seen = await phone.evaluate(() => [...(window as unknown as { seen: string[] }).seen]);
    expect(seen.sort()).toEqual(['Attendance', 'Next class']);
    await other.close();
  });
});
