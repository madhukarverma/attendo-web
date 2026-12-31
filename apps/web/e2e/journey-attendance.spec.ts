import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  atHome,
  card,
  chooseSemesterOne,
  finishOnboarding,
  mark,
  SIGNED_IN,
  signIn,
  signInOnboarded,
  studentFor,
  TEST_MORNING,
} from './journeys';
import { otherDevice } from './other-device';
import {
  appSettled,
  deviceDatabases,
  errorAlert,
  layoutShift,
  seriousAxeIssues,
} from './page-checks';
import { hold } from './slow-network';

// Journeys 2 and 3 (14.2) for a seeded student, against the local Supabase (14.1): Classes in list
// mode, today and the days around it, undoing with the toast, and what Home makes of it; then swipe
// mode on another day, and one undo for both; the same with a timetable; a subject's page; adding
// subjects; and last how that page opens. The page's clock starts at 14.3's fixed time and runs on;
// the server's is the real one. Once the sync chip says all is saved (4.4.8), a new browser, whose
// device database is empty, signs in as the same student and finds the marks: they came back from
// the server.

// In turn: they share the student.
test.describe.configure({ mode: 'default' });

const PRESSED = { pressed: true } as const;

/** A day on the strip (8.4), by its text: "14 Sep", which the browsers write "14 Sept" too. */
function day(page: Page, date: string) {
  return page.getByRole('radio', { name: new RegExp(`^\\w{3}, ${date}`, 'u') });
}

/** How far the chosen day is from the middle of the strip, in pixels. */
function offCenter(page: Page): Promise<number> {
  return page.getByRole('radiogroup', { name: 'Day' }).evaluate((strip) => {
    const middle = (element: Element | null | undefined) => {
      const { left, width } = element?.getBoundingClientRect() ?? new DOMRect();
      return left + width / 2;
    };
    return Math.abs(middle(strip) - middle(strip.querySelector(':checked')?.parentElement));
  });
}

async function expectCentred(page: Page): Promise<void> {
  // It slides there, in Apple mode.
  await expect.poll(() => offCenter(page)).toBeLessThanOrEqual(1);
}

test.describe('8.4 marking classes', { tag: '@smoke' }, () => {
  test('14.2-2 ATT-F-010 ATT-F-011 ATT-F-012 ATT-F-030 HOME-F-003 A11Y-N-001 a student marks today and another day, sees each percentage follow, undoes with the toast, and finds the marks on another device', async ({
    page,
    browser,
  }, testInfo) => {
    test.slow();
    const student = studentFor('attendance', testInfo.project.name);
    await page.clock.install({ time: TEST_MORNING });
    await signIn(page, student);
    await expect(page).toHaveURL('/onboarding');
    await chooseSemesterOne(page);
    await finishOnboarding(page);
    const attendance = page.getByRole('region', { name: 'Attendance' });
    await expect(attendance).toContainText('0%');
    await expect(attendance).toContainText('No attendance marked yet.');
    const calendarsLine = page.getByText('Heads up: 1st Assessment tomorrow.');
    await expect(calendarsLine).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Main' })
      .getByRole('link', { name: 'Classes' })
      .click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Classes');
    await expect(page.getByText(/^Tue, 15 Sep/u)).toBeVisible();
    await expect(calendarsLine).toBeVisible();
    // Semester I's subjects, A to Z by short name (Stage 2 D5).
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      'DLCO',
      'DS Lab',
      'DSA',
      'Maths',
      'OS',
      'Python',
      'Python Lab',
    ]);

    await mark(page, 'DSA', 'Present').click();
    // Coming up under the next press, it would take that.
    await expect(page.getByText('Marked DSA present')).toBeVisible();
    await expect(card(page, 'DSA')).toContainText('100%');
    await expect(card(page, 'DSA')).toContainText('On track');
    await expect(card(page, 'DSA')).toContainText("Don't miss the next class");

    await mark(page, 'OS', 'Absent').click();
    await expect(card(page, 'OS')).toContainText('0%');
    await expect(card(page, 'OS')).toContainText('Below 75%');
    await expect(card(page, 'OS')).toContainText('Attend the next 3');
    await card(page, 'OS').getByRole('button', { name: '×2, a double class: OS' }).click();
    await expect(card(page, 'OS')).toContainText('Attend the next 6');

    await mark(page, 'Maths', 'No class').click();
    await mark(page, 'Python', 'Present').click();
    await expect(card(page, 'Python')).toContainText('100%');
    // The pressed button again clears the mark.
    await mark(page, 'Python', 'Present').click();
    await expect(card(page, 'Python')).toContainText('0%');

    const undo = page.getByRole('button', { name: 'Undo' });
    await test.step('ATT-F-030 undoes from the keyboard, which goes on where it was', async () => {
      await mark(page, 'DLCO', 'Present').press('Enter');
      await expect(page.getByText('Marked DLCO present')).toBeVisible();
      await expect(card(page, 'DLCO')).toContainText('100%');
      // The toast, then its action: sonner's own shortcut, which the region's name says.
      await page.keyboard.press('Alt+T');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(undo).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(card(page, 'DLCO')).toContainText('0%');
      await expect(undo).toHaveCount(0);
      await expect(mark(page, 'DLCO', 'Present')).toBeFocused();
    });

    const expectMarks = async (on: Page) => {
      await expect(card(on, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
      await expect(card(on, 'OS').getByRole('button', PRESSED)).toHaveText(['×2', 'Absent']);
      await expect(card(on, 'Maths').getByRole('button', PRESSED)).toHaveText(['No class']);
      await expect(card(on, 'Python').getByRole('button', PRESSED)).toHaveCount(0);
      await expect(card(on, 'DLCO').getByRole('button', PRESSED)).toHaveCount(0);
      await expect(card(on, 'OS')).toContainText('Attend the next 6');
    };
    await expectMarks(page);
    await page.reload();
    await expectMarks(page);
    await expectCentred(page);

    const today = page.getByRole('button', { name: /, back to today$/u });
    await test.step('ATT-F-012 marks yesterday, and an undo goes back to it', async () => {
      await day(page, '14 Sep').check();
      await expect(page).toHaveURL('/app/classes?date=2026-09-14');
      // The calendar's line is about today.
      await expect(calendarsLine).toBeHidden();
      await expectCentred(page);
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveCount(0);
      await mark(page, 'DSA', 'Absent').click();
      await expect(card(page, 'DSA')).toContainText('50%');
      await expect(day(page, '14 Sep')).toHaveAccessibleName(/, marked$/u);
      await today.click();
      await expect(page).toHaveURL('/app/classes');
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
      await undo.click();
      await expect(page).toHaveURL('/app/classes?date=2026-09-14');
      await expect(card(page, 'DSA')).toContainText('100%');
      await expect(day(page, '14 Sep')).toHaveAccessibleName(/^Mon, 14 Sept?, Ganesh Chaturthi$/u);

      await mark(page, 'DSA', 'Absent').click();
      await expect(page.getByText('Marked DSA absent')).toBeVisible();
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
      // The day is in the address, so a reload keeps it.
      await page.reload();
      await expect(day(page, '14 Sep')).toBeChecked();
      await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveText(['Absent']);
    });

    await test.step('ATT-F-012 goes to any day of the term: by a day, or by its date', async () => {
      await day(page, '14 Sep').press('ArrowRight');
      await expect(day(page, '15 Sep')).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(day(page, '16 Sep')).toBeChecked();
      await expect(page.getByText('You can mark this day when it comes.')).toBeVisible();
      await expect(mark(page, 'DSA', 'Present')).toBeDisabled();

      // The arrow key held down, without a connection. Safari stops an address that changes more
      // than 100 times in 10 seconds.
      await page.context().setOffline(true);
      for (let days = 0; days < 90; days++) await page.keyboard.press('ArrowRight');
      await expect(day(page, '15 Dec')).toBeChecked();
      await expect(page).toHaveURL('/app/classes?date=2026-12-15');
      await page.context().setOffline(false);

      // An iPhone opens its calendar only for a tap on the date field itself, which is see-through
      // and lies on the button.
      const field = page.getByRole('textbox', { name: 'Choose a date' });
      const button = page.getByRole('button', { name: 'Choose a date' });
      expect(await field.boundingBox()).toEqual(await button.boundingBox());
      await field.fill('2026-08-27');
      await expect(day(page, '27 Aug')).toBeChecked();
      await expectCentred(page);
      await expect(mark(page, 'DSA', 'Present')).toBeEnabled();
      await today.click();
      await expectMarks(page);
    });

    // The push waits 2 seconds after the last change; "Saved" means nothing is left to send.
    await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
      timeout: 15_000,
    });

    await test.step('HOME-F-002 HOME-U-001 Home shows how the semester stands, and on the next visit before the server answers', async () => {
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'Home' })
        .click();
      await atHome(page);
      const expectNumbers = async () => {
        // DSA 1 of 2 and OS 0 of 2, of the 200 lectures planned.
        await expect(attendance).toContainText('25%');
        await expect(attendance).toContainText('2 subjects below 75%');
        await expect(attendance).toContainText('196 lectures left');
      };
      await expectNumbers();
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
      const letAnswersGo = await hold(page, '**/rest/v1/**');
      await page.reload();
      await expectNumbers();
      await atHome(page);
      letAnswersGo();
    });

    const other = await browser.newContext();
    const phone = await other.newPage();
    await phone.clock.install({ time: TEST_MORNING });
    await signIn(phone, student);
    await phone.goto('/app/classes');
    await appSettled(phone);
    await expectMarks(phone);
    await day(phone, '14 Sep').check();
    await expect(card(phone, 'DSA').getByRole('button', PRESSED)).toHaveText(['Absent']);
    await other.close();

    await test.step('AUTH-F-006 4.4.9 signs out from the avatar’s menu, and nothing stays on the device', async () => {
      await page
        .getByRole('navigation', { name: 'Main' })
        .getByRole('link', { name: 'Classes' })
        .click();
      await expectMarks(page);
      const signOut = async () => {
        await page.getByRole('button', { name: 'Account menu' }).click();
        await page.getByRole('menuitem', { name: 'Sign out' }).click();
      };
      // What the student changes while the final push still goes isn't lost: they are asked.
      const letPushGo = await hold(page, '**/rpc/sync_push');
      const nextPush = () => page.waitForRequest('**/rpc/sync_push');
      // The page's own push goes first, and waits; so the next one is sign-out's.
      const [usual] = await Promise.all([nextPush(), mark(page, 'Python', 'Present').click()]);
      const final = nextPush();
      await signOut();
      expect((await final).postData()).toBe(usual.postData());
      await mark(page, 'Python', 'Present').click();
      letPushGo();
      await expect(errorAlert(page, 'SYNC-205')).toContainText('1 change on this device will be');
      await page.getByRole('button', { name: 'Keep me signed in' }).click();
      await expect(card(page, 'Python')).toContainText('0%');
      await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved');

      // The connection drops just as the server should end the session: the student stays signed
      // in, and the marks come back to the device, on the screen that was open all along.
      await page.route('**/app/classes', (route) =>
        route.request().method() === 'POST' ? route.abort() : route.fallback(),
      );
      await signOut();
      await expect(errorAlert(page, 'SYS-900')).toBeVisible();
      await page.unroute('**/app/classes');
      await expectMarks(page);
      await mark(page, 'Python', 'Present').click();
      await expect(card(page, 'Python')).toContainText('100%');
      await mark(page, 'Python', 'Present').click();
      await expect(card(page, 'Python')).toContainText('0%');

      await signOut();
      // Without a session the open page leads to sign-in too, and in Safari that load can win.
      await expect(page).toHaveURL(/\/sign-in(\?next=%2Fapp)?$/u);
      expect(await deviceDatabases(page)).toEqual([]);
      await page.goBack();
      await expect(page).toHaveURL(/\/sign-in\?next=/u);
      expect(await deviceDatabases(page)).toEqual([]);
    });
  });
});

/** The card in front (8.4), the one a swipe or a button marks. */
function front(page: Page): Locator {
  return page.locator('.ui-swipe__card--front');
}

function inFront(page: Page): Locator {
  return front(page).getByRole('heading', { level: 2 });
}

/** Drags it by a part of its width and of its height, and lets go. */
async function drag(page: Page, [x, y]: readonly [number, number]): Promise<void> {
  // It may be on its way back. On a busy machine it can stand still there for the two frames that
  // hover() looks at, and then the mouse would come down where it has left: so wait for its place.
  await expect(front(page)).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await front(page).hover();
  const box = await front(page).boundingBox();
  if (!box) throw new Error('No card in front.');
  const from = [box.x + box.width / 2, box.y + box.height / 2] as const;
  await page.mouse.down();
  await page.mouse.move(from[0] + x * box.width, from[1] + y * box.height, { steps: 5 });
  await page.mouse.up();
}

/** ATT-U-021: on small phones too, Swipe's buttons are above the navigation, and in reach. */
async function expectButtonsInReach(page: Page): Promise<void> {
  const button = (name: string) =>
    page.getByRole('main').getByRole('button', { name, exact: true });
  const size = page.viewportSize();
  const scrolls = () =>
    page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight);
  /** How much higher the cards are than the longest one needs, which the device's font decides. */
  const spare = () =>
    page.locator('.ui-swipe').evaluate((stack) => {
      const cards = [...stack.querySelectorAll<HTMLElement>('.ui-swipe__card')];
      const highest = () => Math.max(...cards.map((each) => each.offsetHeight));
      const height = highest();
      for (const each of cards) each.style.alignSelf = 'start';
      const needed = highest();
      for (const each of cards) each.style.alignSelf = '';
      return height - needed;
    });
  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 664],
    [412, 732],
  ] as const) {
    await page.setViewportSize({ width, height });
    // The cards take the height that is left, so the page scrolls only when they need more.
    await expect.poll(async () => ((await scrolls()) ? await spare() : 0)).toBeLessThanOrEqual(1);
    const fits = !(await scrolls());
    const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? 0;
    const navigation = page.getByRole('navigation', { name: 'Main' });
    for (const name of ['Undo', 'Absent', 'No class', 'Present', 'Present ×2']) {
      // With its name below it.
      const place = button(name).locator('..');
      const above = async () =>
        (await top(navigation)) - (await top(place)) - ((await place.boundingBox())?.height ?? 0);
      await expect.poll(above).toBeGreaterThanOrEqual(0);
      if (fits) expect(await above()).toBeLessThan(20);
      // Nothing lies over it.
      await button(name).click({ trial: true });
    }
  }
  // The last of them has room for a wide font too.
  expect(await scrolls()).toBe(false);
  if (size) await page.setViewportSize(size);
}

test('14.2-3 8.4 ATT-F-020 ATT-F-030 ATT-U-021 A11Y-N-001 a student swipes a day’s subjects by drag, key and button, and undoes across List and Swipe', async ({
  page,
}, testInfo) => {
  test.slow();
  await page.clock.install({ time: TEST_MORNING });
  await signInOnboarded(page, studentFor('attendance', testInfo.project.name));
  // A day that journey 2 leaves alone.
  await page.goto('/app/classes?date=2026-09-10');
  await expect(day(page, '10 Sep')).toBeChecked();
  const main = page.getByRole('main');
  const button = (name: string) => main.getByRole('button', { name, exact: true });
  const undo = button('Undo');
  const show = (view: 'List' | 'Swipe') => page.getByText(view, { exact: true }).click();

  await test.step('ATT-F-030 DSA, marked in List, is unmarked by "Undo" in Swipe, and back in the stack', async () => {
    await mark(page, 'DSA', 'Present').click();
    await expect(card(page, 'DSA').getByRole('button', PRESSED)).toHaveText(['Present']);
    await show('Swipe');
    await expect(page).toHaveURL('/app/classes?date=2026-09-10&mode=swipe');
    await expect(inFront(page)).toHaveText('DLCO');
    // The mouse left the focus on the switch, but the arrows are the cards' at once.
    await page.keyboard.press('ArrowRight');
    await expect(inFront(page)).toHaveText('DS Lab');
    await undo.click();
    await expect(inFront(page)).toHaveText('DLCO');
    await undo.click();
    await expect(inFront(page)).toHaveText('DSA');
    await expect(undo).toHaveAttribute('aria-disabled', 'true');
  });

  const said = main.getByRole('status');
  await test.step('ATT-F-020 marks by dragging to each side, and with keys and buttons', async () => {
    await drag(page, [0.5, 0]);
    await expect(said).toContainText('DSA: ');
    // The rest, A to Z.
    await expect(inFront(page)).toHaveText('DLCO');
    await drag(page, [-0.5, 0]);
    await expect(inFront(page)).toHaveText('DS Lab');
    await drag(page, [0, 0.6]);
    await expect(inFront(page)).toHaveText('Maths');
    await drag(page, [0, -0.6]);
    await expect(inFront(page)).toHaveText('OS');
    await page.keyboard.press('ArrowLeft');
    await expect(inFront(page)).toHaveText('Python');
    await page.keyboard.press('ArrowUp');
    await expect(inFront(page)).toHaveText('Python Lab');
    // The cards that went are beside the page, not part of it.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0);
  });

  await test.step('ATT-U-021 the buttons are above the navigation on small phones', async () => {
    await expectButtonsInReach(page);
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }
  });

  await test.step('9.12 says when every subject is marked', async () => {
    await button('No class').click();
    await expect(page.getByRole('heading', { level: 2, name: 'All caught up!' })).toBeVisible();
    await expect(front(page)).toHaveCount(0);
    await expect(page.getByText(/^Every subject is marked for Thu, 10 Sept?\.$/u)).toBeVisible();
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }
  });

  await test.step('ATT-F-030 one undo for both: the last change first, wherever it was made', async () => {
    await page.keyboard.press('Control+z');
    await expect(inFront(page)).toHaveText('Python Lab');
    await show('List');
    await expect(page).toHaveURL('/app/classes?date=2026-09-10');
    await expect(card(page, 'Python Lab').getByRole('button', PRESSED)).toHaveCount(0);
    await mark(page, 'Python Lab', 'Absent').click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(card(page, 'Python Lab').getByRole('button', PRESSED)).toHaveCount(0);
    await show('Swipe');
    await undo.click();
    await expect(inFront(page)).toHaveText('Python');
  });

  await test.step('the marks are saved, and the address keeps the view', async () => {
    await expect(page).toHaveURL('/app/classes?date=2026-09-10&mode=swipe');
    await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
      timeout: 15_000,
    });
    await page.reload();
    await expect(inFront(page)).toHaveText('Python');
    // The visit's changes are over, and with them their undo.
    await expect(undo).toHaveAttribute('aria-disabled', 'true');
    await show('List');
    for (const [shortName, pressed] of Object.entries({
      DLCO: ['Absent'],
      'DS Lab': ['No class'],
      DSA: ['Present'],
      Maths: ['×2', 'Present'],
      OS: ['Absent'],
      Python: [],
      'Python Lab': [],
    })) {
      await expect(card(page, shortName).getByRole('button', PRESSED)).toHaveText(pressed);
    }
  });
});

test(
  '8.4 5.5 ATT-F-020 ATT-F-030 ATT-U-021 HOME-F-002 PERF-N-001 a student’s day follows the timetable they made on another device: its classes in order, the others folded, and Swipe asks only for those',
  { tag: '@smoke' },
  async ({ page }, testInfo) => {
    test.slow();
    const student = studentFor('attendance', testInfo.project.name);
    const { subjects, addClasses } = await otherDevice(student);
    const weekly = (name: string, weekday: number, starts_at: string, ends_at: string) => {
      const subject_id = subjects.get(name);
      if (subject_id === undefined) throw new Error(`${student} has no ${name}.`);
      return { subject_id, weekday, starts_at, ends_at };
    };
    const removeClasses = await addClasses([
      weekly('Digital Logic and Computer Organization', 1, '09:00', '09:50'),
      weekly('Operating Systems', 2, '09:00', '09:50'),
      weekly('Problem Solving and Programming', 2, '10:00', '10:50'),
      weekly('Operating Systems', 2, '14:00', '15:40'),
      weekly('Mathematical Foundations of Computer Applications', 3, '09:00', '09:50'),
      weekly('Data Structures and Applications', 3, '11:00', '11:50'),
      weekly('Mathematical Foundations of Computer Applications', 3, '14:00', '14:50'),
      weekly('Data Structures Lab using C', 6, '10:00', '12:30'),
    ]);
    const main = page.getByRole('main');
    const cards = main.getByRole('heading', { level: 2 });
    const others = main.getByRole('button', { name: /^Not on /u });
    const show = (view: 'List' | 'Swipe') => page.getByText(view, { exact: true }).click();
    const expectNoIssues = async () => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
    };
    const FOLDED = ['DLCO', 'DS Lab', 'OS', 'Python', 'Python Lab'];

    try {
      await page.clock.install({ time: TEST_MORNING });
      await signInOnboarded(page, student);
      // A Wednesday that no other test marks.
      await page.goto('/app/classes?date=2026-09-09');
      await expect(cards).toHaveText(['Maths', 'DSA']);
      await expect(card(page, 'Maths')).toContainText('9:00 AM to 9:50 AM and 2:00 PM to 2:50 PM');
      // From the device, on the next visit, all of it is there at once.
      await page.reload();
      await expect(cards).toHaveText(['Maths', 'DSA']);
      expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);

      await test.step('8.4 marks an extra class of a subject that is folded', async () => {
        await expect(others).toHaveText("Not on this day's timetable (5)");
        await others.press('Enter');
        await expect(others).toHaveAttribute('aria-expanded', 'true');
        await expect(cards).toHaveText(['Maths', 'DSA', ...FOLDED]);
        await expectNoIssues();
        await mark(page, 'OS', 'Present').click();
        await expect(page.getByText('Marked OS present')).toBeVisible();
      });

      await test.step('ATT-F-020 Swipe has the day’s two subjects, and the one that "Undo" brings back', async () => {
        await show('Swipe');
        await expect(inFront(page)).toHaveText('Maths');
        await expect(front(page)).toContainText('2:00 PM to 2:50 PM');
        await expectButtonsInReach(page);
        await expectNoIssues();
        await page.keyboard.press('ArrowRight');
        await expect(inFront(page)).toHaveText('DSA');
        await page.keyboard.press('ArrowRight');
        await expect(page.getByRole('heading', { level: 2, name: 'All caught up!' })).toBeVisible();
        await expect(
          page.getByText(/^Every class on Wed, 9 Sept?'s timetable is marked\.$/u),
        ).toBeVisible();
        await page.keyboard.press('Control+z');
        await expect(inFront(page)).toHaveText('DSA');
        await page.keyboard.press('Control+z');
        await page.keyboard.press('Control+z');
        await expect(inFront(page)).toHaveText('OS');
        await show('List');
        await expect(main.getByRole('button', PRESSED)).toHaveCount(0);
      });

      await test.step('5.5 the strip names the holiday, which has every subject; a Saturday has its class', async () => {
        await day(page, '14 Sep').check();
        await expect(day(page, '14 Sep')).toHaveAccessibleName(
          /^Mon, 14 Sept?, Ganesh Chaturthi, marked$/u,
        );
        await expect(cards).toHaveText([
          'DLCO',
          'DS Lab',
          'DSA',
          'Maths',
          'OS',
          'Python',
          'Python Lab',
        ]);
        await expect(others).toHaveCount(0);
        await day(page, '12 Sep').check();
        await expect(cards).toHaveText(['DS Lab']);
        await expect(card(page, 'DS Lab')).toContainText('10:00 AM to 12:30 PM');
      });

      await test.step('HOME-F-002 today’s other marks are in sight, and Home counts its classes', async () => {
        await day(page, '15 Sep').check();
        // Journey 2 marked DSA and Maths, so the others are open.
        await expect(others).toHaveText("Not on today's timetable (5)");
        await expect(cards).toHaveText([
          'OS',
          'Python',
          'DLCO',
          'DS Lab',
          'DSA',
          'Maths',
          'Python Lab',
        ]);
        await page
          .getByRole('navigation', { name: 'Main' })
          .getByRole('link', { name: 'Home' })
          .click();
        // One mark is for both of OS's classes.
        await expect(page.getByRole('region', { name: 'Attendance' })).toContainText(
          '3 classes today, 2 marked',
        );
        await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
          timeout: 15_000,
        });
        await page.reload();
        await expect(page.getByText('3 classes today, 2 marked')).toBeVisible();
        expect(await layoutShift(page)).toBeLessThanOrEqual(0.05);
      });
    } finally {
      // The other tests share the student.
      await removeClasses();
    }
  },
);

test(
  '8.4 5.1 ATT-F-030 ATT-302 A11Y-N-001 a student opens a subject from its card, corrects a day and sees the numbers follow, then edits, archives and restores it',
  { tag: '@smoke' },
  async ({ page }, testInfo) => {
    await page.clock.install({ time: TEST_MORNING });
    await signInOnboarded(page, studentFor('attendance', testInfo.project.name));
    // A subject that journeys 2 and 3 leave without a mark.
    await page.goto('/app/classes?date=2026-09-08');
    await mark(page, 'Python', 'Absent').click();
    await card(page, 'Python').getByRole('link').click();
    await expect(page).toHaveURL(/\/app\/classes\/[\da-f-]{36}\?date=2026-09-08$/u);
    const main = page.getByRole('main');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Python');
    await expect(main).toContainText('Problem Solving and Programming');
    await expect(main).toContainText('0.0%');
    await expect(main).toContainText('Below 75%');
    await expect(main).toContainText('Attend the next 3');
    await expect(main).toContainText('You can miss 9 of the 39 lectures left.');

    const day = main.getByRole('button', { name: /^Tue, 8 Sep/u });
    await expect(day).toContainText('Absent');
    await day.press('Enter');
    const marks = main.getByRole('group', { name: /^Python, Tue, 8 Sep/u });
    const present = marks.getByRole('button', { name: 'Present' });
    const count = (name: string) => main.getByRole('term').filter({ hasText: name }).locator('+ *');
    await present.click();
    await expect(main).toContainText('100.0%');
    await main.getByRole('button', { name: '×2, a double class: Python' }).click();
    await expect(count('Present')).toHaveText('2');
    await expect(main).toContainText('You can miss 10 of the 38 lectures left.');
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme });
      expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
    }

    await test.step('a cleared day stays while it is open, and the toast brings its mark back', async () => {
      await present.click();
      await expect(count('Held')).toHaveText('0');
      await expect(marks.getByRole('button', PRESSED)).toHaveCount(0);
      await page.getByRole('button', { name: 'Undo' }).click();
      await expect(count('Held')).toHaveText('2');
      await expect(marks.getByRole('button', PRESSED)).toHaveText(['Present']);
    });

    const edit = main.getByRole('button', { name: 'Edit subject' });
    const sheet = page.getByRole('dialog', { name: 'Edit subject' });
    async function setTarget(from: string, to: string) {
      await edit.click();
      const target = sheet.getByRole('textbox', { name: 'Target (%)' });
      await expect(target).toHaveValue(from);
      await target.fill(to);
      await sheet.getByRole('button', { name: 'Save' }).click();
      await expect(sheet).toHaveCount(0);
      await expect(count('Target')).toHaveText(`${to}%`);
    }

    await test.step('a new target changes what the numbers mean, and the sheet gives the focus back', async () => {
      await edit.click();
      await expect(sheet).toBeVisible();
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
      // What a save says is heard, though the sheet hides the page.
      await expect(main.getByRole('status')).toHaveCount(1);
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
      await expect(edit).toBeFocused();
      await setTarget('75', '90');
      await expect(edit).toBeFocused();
      await expect(
        main.getByRole('status').filter({ hasText: 'Problem Solving and Programming saved.' }),
      ).toHaveCount(1);
      await expect(main).toContainText('You can miss 4 of the 38 lectures left.');
    });

    await test.step('archived, its marks can only be read and Classes has no card for it, until it is restored', async () => {
      await main.getByRole('button', { name: 'Archive' }).click();
      await expect(main).toContainText("This subject is archived, so its marks can't be changed.");
      await expect(main).toContainText('100.0%');
      await expect(day).toHaveCount(0);
      expect(await seriousAxeIssues(page)).toEqual([]);
      await main.getByRole('link', { name: 'Classes' }).click();
      await expect(card(page, 'Python Lab')).toBeVisible();
      await expect(card(page, 'Python')).toHaveCount(0);
      await page.goBack();
      await main.getByRole('button', { name: 'Restore' }).press('Enter');
      await expect(main.getByRole('button', { name: 'Archive' })).toBeFocused();
      await expect(day).toBeVisible();
      await setTarget('90', '75');
    });

    await test.step('Classes shows the same, on the day it was left at', async () => {
      await main.getByRole('link', { name: 'Classes' }).click();
      await expect(page).toHaveURL('/app/classes?date=2026-09-08');
      await expect(card(page, 'Python').getByRole('button', PRESSED)).toHaveText(['×2', 'Present']);
      // As it was before, for the next run.
      await mark(page, 'Python', 'Present').click();
      await expect(card(page, 'Python')).toContainText('0%');
      await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
        timeout: 15_000,
      });
    });
  },
);

test(
  '8.4 A11Y-N-001 a student adds subjects on Classes, from the programme’s courses and by hand',
  { tag: '@smoke' },
  async ({ page }, testInfo) => {
    await page.clock.install({ time: TEST_MORNING });
    await signInOnboarded(page, studentFor('attendance', testInfo.project.name));
    await page.goto('/app/classes');
    const main = page.getByRole('main');
    const button = main.getByRole('button', { name: 'Add a subject' });
    const sheet = page.getByRole('dialog', { name: 'New subject' });
    const expectNoIssues = async () => {
      for (const colorScheme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme });
        expect(await seriousAxeIssues(page), colorScheme).toEqual([]);
      }
    };
    await button.click();
    await expect(sheet).toBeVisible();
    await expectNoIssues();
    await sheet.getByRole('button', { name: "Add from my programme's courses" }).click();
    // Semester I's are all there.
    const electives = sheet.getByRole('group').first();
    await expect(electives).toHaveAccessibleName('Electives');
    await expectNoIssues();
    // The first that an earlier run hasn't taken: "CA7A1 Data Science", and below it "Data Sci".
    const course = electives.locator('label').first();
    const [title = '', shortName = ''] = (await course.innerText()).split('\n');
    await course.click();
    await sheet.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();

    await button.press('Enter');
    await sheet.getByRole('textbox', { name: 'Subject name' }).fill('Communicative English');
    await page.keyboard.press('Enter');
    await expect(sheet).toHaveCount(0);
    await expect(card(page, 'CE')).toContainText('Communicative English');

    /** For the next run: these tests share the student. */
    const archive = async (name: string) => {
      await card(page, name).getByRole('link').click();
      await main.getByRole('button', { name: 'Archive' }).click();
      await expect(main.getByRole('button', { name: 'Restore' })).toBeVisible();
      await main.getByRole('link', { name: 'Classes' }).click();
      await expect(button).toBeVisible();
      await expect(card(page, name)).toHaveCount(0);
    };
    await card(page, shortName).getByRole('link').click();
    await expect(main).toContainText(title.slice(title.indexOf(' ') + 1));
    // The course's own 45 lecture hours, at the college's 75%.
    await expect(main).toContainText('You can miss 11 of the 45 lectures left.');
    await page.goBack();
    await archive(shortName);
    await archive('CE');
    await expect(page.getByRole('status', { name: 'Sync status' })).toHaveText('Saved', {
      timeout: 15_000,
    });
  },
);

test.describe('9.8 from a subject’s card to its page', { tag: '@smoke' }, () => {
  // Nothing is changed here.
  test.use({ storageState: SIGNED_IN });

  /** Opens DSA's page by its name, with what each view transition moves held at its start. */
  async function openHeld(page: Page) {
    await page.clock.install({ time: TEST_MORNING });
    await page.goto('/app/classes');
    const name = card(page, 'DSA').getByRole('link');
    await name.scrollIntoViewIfNeeded();
    const transitions = await page.evaluateHandle(() => {
      const started: Animation[][] = [];
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (options) => {
        const moving: Animation[] = [];
        started.push(moving);
        const transition = start(options);
        void transition.ready.then(() => {
          for (const animation of document.getAnimations()) {
            const { effect } = animation;
            const pseudo = effect instanceof KeyframeEffect ? effect.pseudoElement : null;
            if (!pseudo?.startsWith('::view-transition-group(subject-')) continue;
            animation.pause();
            moving.push(animation);
          }
        });
        return transition;
      };
      return started;
    });
    await name.click();
    return transitions;
  }

  test('MOT-U-009 MOT-U-010 its name grows into the page’s title, and the page can be used meanwhile', async ({
    page,
  }) => {
    const transitions = await openHeld(page);
    const timing = () =>
      transitions.evaluate((started) =>
        started.map((moving) =>
          moving.map(({ effect }) => [
            effect?.getTiming().duration,
            (effect as KeyframeEffect).getKeyframes()[0]?.easing,
          ]),
        ),
      );
    await expect.poll(timing).toEqual([[[200, 'cubic-bezier(0.2, 0.8, 0.2, 1)']]]);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('DSA');
    await page.getByRole('button', { name: 'Edit subject' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit subject' })).toBeVisible();
  });

  test('8.4 it opens on a slow connection too when a day was chosen just before', async ({
    page,
  }) => {
    await page.clock.install({ time: TEST_MORNING });
    await page.goto('/app/classes');
    // It comes after the time that a choice takes to be in the address.
    await page.route(/\/app\/classes\/[\da-f-]{36}/u, async (route) => {
      await new Promise((answer) => setTimeout(answer, 1_000));
      await route.continue();
    });
    await day(page, '14 Sep').check();
    await card(page, 'DSA').getByRole('link').click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('DSA');
    await expect(page).toHaveURL(/\?date=2026-09-14$/u);
  });

  test('MOT-U-010 SET-F-030 in None mode nothing grows: the page is there at once', async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const transitions = await openHeld(page);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('DSA');
    expect(await transitions.evaluate((started) => started.length)).toBe(0);
  });
});
