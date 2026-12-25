import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { endMadeUpSession, holdMadeUpSession, MADE_UP_DATABASE } from './made-up-student';
import { seriousAxeIssues } from './page-checks';

// Stage 1 TG12's proof for Settings › Academics (ONB-F-006): a semester with no subjects offers
// the onboarding choices; the subjects saved there, and those added (8.4: typed in, or from the
// programme's courses), edited, archived and restored after, are written to the device database
// with a change queued for the server (4.4.4) and are kept over a reload; a semester change needs
// a session. These run on
// /e2e/settings?section=academics: the same section inside the app shell, with made-up data
// (Semester I of NIT Trichy MCA, nothing on the server yet) for a made-up student, whose session
// no server takes. journey-academics.spec.ts runs the real page for a seeded student, with every
// change read back from the server (TG15).

interface Stored {
  subjects: {
    name: string;
    code: string | null;
    type: string;
    target_percent: number;
    lecture_hours: number | null;
    credits: number | null;
    color_index: number;
    archived_at: string | null;
  }[];
  queued: number;
}

/** The made-up user's subjects on the device, and how many changes wait for the server. */
function onDevice(page: Page): Promise<Stored> {
  return page.evaluate(
    (name) =>
      new Promise<Stored>((resolve) => {
        const request = indexedDB.open(name);
        request.onsuccess = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('subjects')) {
            db.close();
            resolve({ subjects: [], queued: 0 });
            return;
          }
          const transaction = db.transaction(['subjects', 'outbox']);
          const subjects = transaction.objectStore('subjects').getAll();
          const queued = transaction.objectStore('outbox').count();
          transaction.oncomplete = () => {
            db.close();
            resolve({
              subjects: (subjects.result as Stored['subjects']).filter(
                (row) => !('deleted_at' in row) || row.deleted_at === null,
              ),
              queued: queued.result,
            });
          };
        };
        request.onerror = () => {
          resolve({ subjects: [], queued: 0 });
        };
      }),
    MADE_UP_DATABASE,
  );
}

async function open(page: Page) {
  await holdMadeUpSession(page);
  const response = await page.goto('/e2e/settings?section=academics');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('Academics');
}

/** Saves the onboarding choices as offered: every Semester I course but project work. */
async function chooseSubjects(page: Page) {
  await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible();
  await page.getByRole('button', { name: 'Save subjects' }).click();
  await expect(page.getByRole('heading', { name: 'Subjects', exact: true })).toBeFocused();
}

/** What adds a subject (8.4): the button, its sheet, and the sheet's way to the courses. */
function adding(page: Page) {
  const sheet = page.getByRole('dialog', { name: 'New subject' });
  return {
    button: page.getByRole('button', { name: 'Add a subject' }),
    sheet,
    toCourses: sheet.getByRole('button', { name: "Add from my programme's courses" }),
    add: sheet.getByRole('button', { name: 'Add', exact: true }),
  };
}

test.describe('ONB-F-006 Settings › Academics', { tag: '@smoke' }, () => {
  test('a semester with no subjects offers the onboarding choices; they are kept and queued', async ({
    page,
  }) => {
    await open(page);
    const card = page.getByRole('region', { name: 'College and semester' });
    await expect(card).toContainText('NIT Tiruchirappalli');
    await expect(card).toContainText('Semester I');
    await expect(card).toContainText('July 2026 session');
    await chooseSubjects(page);
    await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(3);

    const stored = await onDevice(page);
    expect(stored.subjects.map((row) => row.name).sort()).toEqual([
      'Data Structures',
      'Data Structures Lab',
      'Operating Systems',
    ]);
    // One change each, waiting for the server this job doesn't have.
    expect(stored.queued).toBe(3);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Edit Operating Systems' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Your subjects' })).toHaveCount(0);
  });

  test('subjects are added, edited, archived and restored from the keyboard, on the device', async ({
    page,
  }) => {
    await open(page);
    await chooseSubjects(page);

    const { button: add, sheet } = adding(page);
    await add.press('Enter');
    await expect(sheet.getByRole('button', { name: 'Close' })).toBeFocused();
    await sheet.getByRole('textbox', { name: 'Subject name' }).focus();
    await page.keyboard.type('Research Methods');
    await page.keyboard.press('Tab');
    await page.keyboard.type('CA701');
    await page.keyboard.press('Enter');
    await expect(sheet.getByRole('alert').filter({ hasText: 'same code' })).toBeVisible();
    await sheet.getByRole('textbox', { name: 'Code (optional)' }).fill('RM01');
    await page.keyboard.press('Enter');
    await expect(sheet).toHaveCount(0);
    await expect(add).toBeFocused();

    await page.getByRole('button', { name: 'Edit Research Methods' }).press('Enter');
    const name = page.getByRole('textbox', { name: 'Subject name' });
    await expect(name).toBeFocused();
    await name.fill('Research Methodology');
    const target = page.getByRole('textbox', { name: 'Target (%)' });
    await expect(target).toHaveValue('75');
    await target.fill('0');
    await page.keyboard.press('Enter');
    await expect(target).toBeFocused();
    await expect(target).toHaveAccessibleDescription('The target is a whole number from 1 to 100.');
    await target.fill('85');
    await page.getByRole('textbox', { name: 'Lecture hours (optional)' }).fill('45');
    await page.getByRole('textbox', { name: 'Credits (optional)' }).fill('2.5');
    // The fourth subject has the fourth colour; the arrow picks the next one.
    const colours = page.getByRole('group', { name: 'Colour' });
    await colours.getByRole('radio', { name: 'Amber' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(colours.getByRole('radio', { name: 'Pink' })).toBeChecked();
    await page.getByRole('button', { name: 'Save' }).press('Enter');
    await expect(page.getByRole('button', { name: 'Edit Research Methodology' })).toBeFocused();

    await page.getByRole('button', { name: 'Archive Operating Systems' }).click();
    const archived = page.getByRole('region', { name: 'Archived' });
    await expect(archived.getByRole('button', { name: 'Restore Operating Systems' })).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'archived' })).toHaveText(
      'Operating Systems archived.',
    );

    let stored = await onDevice(page);
    expect(
      stored.subjects.find((row) => row.name === 'Operating Systems')?.archived_at,
    ).not.toBeNull();
    expect(stored.subjects.find((row) => row.code === 'RM01')).toMatchObject({
      name: 'Research Methodology',
      type: 'theory',
      target_percent: 85,
      lecture_hours: 45,
      credits: 2.5,
      color_index: 4,
    });
    // 3 chosen, 1 added, 1 edit, 1 archive.
    expect(stored.queued).toBe(6);

    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Edit Operating Systems' })).toBeFocused();
    await expect(page.getByRole('region', { name: 'Archived' })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('button', { name: 'Edit Research Methodology' })).toBeVisible();
    stored = await onDevice(page);
    expect(stored.subjects.every((row) => row.archived_at === null)).toBe(true);
  });

  test('8.4 courses of the programme are added from their list, with the keyboard', async ({
    page,
  }) => {
    await open(page);
    await chooseSubjects(page);
    const { button, sheet, toCourses, add } = adding(page);
    await button.press('Enter');
    await toCourses.press('Enter');
    await expect(sheet.getByRole('heading', { level: 3 })).toBeFocused();
    // What onboarding left: its unticked project, and the electives that weren't chosen.
    await expect(sheet.getByRole('group')).toHaveText([
      /^Courses this semesterCA799 Mini Project/u,
      /^ElectivesCA751 Data Mining.*CA752 Cloud Computing/u,
    ]);
    await add.press('Enter');
    await expect(sheet.getByRole('alert')).toHaveText('Pick at least one subject.');
    for (const name of [/^CA752/u, /^CA799/u]) {
      await sheet.getByRole('checkbox', { name }).press('Space');
    }
    await add.press('Enter');
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(page.getByRole('status').filter({ hasText: 'added' })).toHaveText(
      '2 subjects added.',
    );
    await expect(page.getByRole('button', { name: /^Edit / })).toHaveCount(5);

    const { subjects, queued } = await onDevice(page);
    const own = { target_percent: 75, lecture_hours: 4 };
    expect(subjects).toContainEqual(
      expect.objectContaining({ ...own, code: 'CA799', type: 'other', credits: 2, color_index: 3 }),
    );
    expect(subjects).toContainEqual(
      expect.objectContaining({
        ...own,
        code: 'CA752',
        type: 'theory',
        credits: 3,
        color_index: 4,
      }),
    );
    expect(queued).toBe(5);
  });

  test('Cancel leaves the semester as it was', async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Change programme or semester' }).click();
    await expect(page.getByRole('heading', { name: 'Your programme and semester' })).toBeFocused();
    await page.getByRole('radio', { name: /^Semester II/ }).check();
    await page.getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: 'Change programme or semester' })).toBeFocused();
    await expect(page.getByRole('region', { name: 'College and semester' })).toContainText(
      'Semester I',
    );
  });

  test('a semester change after the session ended goes to sign-in, which leads back here', async ({
    page,
  }) => {
    await open(page);
    await endMadeUpSession(page);
    await page.getByRole('button', { name: 'Change programme or semester' }).click();
    await page.getByRole('radio', { name: /^Semester II/ }).check();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page).toHaveURL('/sign-in?next=%2Fapp%2Fsettings%2Facademics');
  });
});

test.describe('Academics on the smallest screen', { tag: '@smoke' }, () => {
  test.use({ viewport: { width: 320, height: 568 } });

  test('A11Y-N-001 the list and the form are no wider than 320 px, whatever a subject is called', async ({
    page,
  }) => {
    const width = () => page.evaluate(() => document.documentElement.scrollWidth);
    await open(page);
    await chooseSubjects(page);
    expect(await width()).toBe(320);
    await page.getByRole('button', { name: 'Edit Operating Systems' }).click();
    await expect(page.getByRole('group', { name: 'Colour' })).toBeVisible();
    expect(await width()).toBe(320);
    // One word, longer than its line.
    const name = 'Electroencephalographically'.repeat(2);
    await page.getByRole('textbox', { name: 'Subject name' }).fill(name);
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('button', { name: `Edit ${name}` })).toBeVisible();
    expect(await width()).toBe(320);
  });

  test('A11Y-N-001 8.4 nor are a new subject’s form and the list of courses, whose button stays in sight', async ({
    page,
  }) => {
    await open(page);
    await chooseSubjects(page);
    const { button, sheet, toCourses, add } = adding(page);
    const widths = () =>
      sheet.evaluate((element) => [
        element.scrollWidth,
        element.querySelector('.ui-sheet__body')?.scrollWidth,
      ]);
    await button.click();
    await expect(toCourses).toBeInViewport({ ratio: 1 });
    expect(await widths()).toEqual([320, 320]);
    await toCourses.click();
    await expect(add).toBeInViewport({ ratio: 1 });
    expect(await widths()).toEqual([320, 320]);
  });

  test('8.4 what was added is said below the button, never under the bar', async ({ page }) => {
    await open(page);
    await chooseSubjects(page);
    const { button, sheet, toCourses, add } = adding(page);
    await button.click();
    await toCourses.click();
    await sheet.getByRole('checkbox', { name: /^CA752/u }).check();
    await add.click();
    await expect(button).toBeFocused();
    /** The room that is left between one that can be read and the bar. */
    const above = async (one: Locator) => {
      const [box, bar] = [await one.boundingBox(), await page.locator('.ui-nav').boundingBox()];
      return box && bar && box.height > 16 ? bar.y - box.y - box.height : NaN;
    };
    const said = page.getByRole('status').filter({ hasText: 'Cloud Computing added.' });
    await expect.poll(() => above(said)).toBeGreaterThan(0);

    // Where the button alone still shows, the focus brings the words along.
    const room = await above(button);
    await button.evaluate((element, down) => {
      element.blur();
      window.scrollBy(0, down);
    }, 4 - room);
    expect(await above(button)).toBeLessThan(8);
    await button.focus();
    await expect.poll(() => above(said)).toBeGreaterThan(0);
  });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`Academics in axe (${colorScheme})`, { tag: '@smoke' }, () => {
    test.use({ colorScheme });

    test('A11Y-N-001 the choices, the list and the form have no axe issues', async ({ page }) => {
      const check = async () => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.map(({ id, nodes }) => `${id} (${String(nodes.length)})`)).toEqual([]);
      };
      await open(page);
      await expect(page.getByRole('heading', { name: 'Your subjects' })).toBeVisible();
      await check();
      await chooseSubjects(page);
      await page.getByRole('button', { name: 'Archive Operating Systems' }).click();
      await check();
      const { button, sheet, toCourses, add } = adding(page);
      await button.click();
      await expect(toCourses).toBeVisible();
      expect(await seriousAxeIssues(page)).toEqual([]);
      await toCourses.click();
      await add.click();
      await expect(sheet.getByRole('alert')).toBeVisible();
      expect(await seriousAxeIssues(page)).toEqual([]);
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
      // An edit asks for the colour too, and a wrong field says why.
      await page.getByRole('button', { name: 'Edit Data Structures', exact: true }).click();
      await page.getByRole('textbox', { name: 'Credits (optional)' }).fill('three');
      await page.getByRole('button', { name: 'Save' }).click();
      await check();
    });
  });
}
