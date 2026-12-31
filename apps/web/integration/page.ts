import { configure, render } from '@testing-library/react';
import { createElement, type ReactNode } from 'react';
import { vi } from 'vitest';
import { parseCookies, serializeCookie } from '../src/lib/supabase/cookies';
import { openSyncDatabase, type SyncSnapshot } from '@attendo/sync';
import { Browser } from './browser';
import { syncAll, type Device } from './device';
import { onboardedStudent, signIn } from './student';

// The app's pages in a browser: what the screens call to save, to follow and to sync the student's
// data, or a whole screen, with a document, its cookies and the browser's device database. For test
// files that run in jsdom.

// The server's Supabase clients are in this process too, and here they take themselves for tabs of
// this browser, which tell each other of their sessions: without a channel nobody does. Then a page
// runs sync by itself, as it does in a browser that has none (coordinate.ts).
Object.assign(globalThis, { BroadcastChannel: undefined });

// Nor does jsdom have what tells a screen of sizes and movement: here nothing has a size or moves.
class NothingSeen {
  observe = () => undefined;
  disconnect = () => undefined;
}
Object.assign(globalThis, { IntersectionObserver: NothingSeen, ResizeObserver: NothingSeen });
Element.prototype.getAnimations = () => [];
// What a screen shows can come from the server.
configure({ asyncUtilTimeout: 15_000 });

/** The browser that this document is open in: they have the same cookies. */
export class PageBrowser extends Browser {
  constructor() {
    super();
    // The test before this one had the same document.
    this.forgetCookies();
  }

  override get cookies(): ReadonlyMap<string, string> {
    return new Map(parseCookies(document.cookie).map(({ name, value }) => [name, value]));
  }

  override keep(name: string, value: string, { maxAge }: { maxAge?: number | undefined } = {}) {
    document.cookie = serializeCookie(name, value, value === '' ? { maxAge: 0 } : { maxAge });
  }

  /**
   * Loads a page of this student's: the app's code starts anew, and knows what the browser keeps.
   * Only `@supabase/ssr` goes on with the client of the page before; it reads the session from the
   * cookies each time, as a new one would.
   */
  async load(userId: string) {
    vi.resetModules();
    const [stores, screens, student, timetable, calendar, home, shell, sync] = await Promise.all([
      Promise.all([
        import('../src/features/onboarding/subject-store'),
        import('../src/features/academics/subject-store'),
        import('../src/features/academics/student-data'),
        import('../src/features/academics/semester-move-store'),
        import('../src/features/attendance/mark-store'),
        import('../src/features/timetable/timetable-store'),
        import('../src/features/calendar/event-store'),
        import('../src/features/settings/sign-out-store'),
      ]),
      Promise.all([
        import('../src/features/attendance/hooks/use-term-marks'),
        import('../src/features/attendance/hooks/use-classes'),
      ]),
      import('../src/features/academics/hooks/use-student'),
      import('../src/features/timetable'),
      import('../src/features/calendar'),
      Promise.all([
        import('../src/lib/appearance/home-layout'),
        import('../src/lib/appearance/use-home-layout'),
        import('../src/lib/appearance/use-appearance'),
        import('../src/lib/appearance/use-preferences'),
        import('../src/lib/appearance/device-preferences'),
      ]),
      Promise.all([import('../src/lib/sync/sync-provider'), import('../src/lib/toasts')]),
      import('../src/lib/sync/coordinate'),
    ]);
    const [{ SyncProvider }, { Toasts }] = shell;
    const [subjects, settings, shared, move, marks, slots, events, account] = stores;
    const [{ useTermMarks }, { useClasses }] = screens;
    const [{ saveHomeLayout }, homeLayout, { useAppearance }, { usePreferences }, preferences] =
      home;
    const heard: { snapshot: SyncSnapshot | null } = { snapshot: null };
    return {
      ...subjects,
      ...settings,
      ...shared,
      ...move,
      ...marks,
      ...slots,
      ...events,
      ...account,
      /** What Classes, Home, the timetable and the calendar read (8.3 to 8.6). */
      useTermMarks,
      useClasses,
      useRefreshStudent: student.useRefreshStudent,
      useTimetable: timetable.useTimetable,
      useDaysSoFar: calendar.useDaysSoFar,
      useStudentDays: calendar.useStudentDays,
      /** Which cards Home has (8.3), and what "Edit Home" saves them with. */
      ...homeLayout,
      saveHomeLayout,
      /** The theme and motion in force here, and the row behind them: ready once it may change. */
      useAppearance,
      usePreferences,
      ...preferences,
      /**
       * A screen inside the shell, which runs sync: all that it says, each time it says something
       * else. It goes with `cleanup()`.
       */
      show(says: () => string): string[] {
        const said: string[] = [];
        function Screen() {
          const now = says();
          if (said.at(-1) !== now) said.push(now);
          return null;
        }
        render(createElement(SyncProvider, { userId, children: createElement(Screen) }));
        return said;
      },
      /**
       * A route's screen inside what the shell gives it: sync and the toasts. Import it after
       * `load`, so that it is this page's. It goes with `cleanup()`.
       */
      open(screen: ReactNode): void {
        const toasts = createElement(Toasts, { label: 'Notifications' });
        render(createElement(SyncProvider, { userId, children: null }, screen, toasts));
      },
      /** What the sync chip and the banner show (4.4.5, 4.4.8). */
      heard,
      /** Has this page run sync, as the shell does. */
      startSync: () =>
        sync.startSync(userId, {
          onSnapshot(snapshot) {
            heard.snapshot = snapshot;
          },
          onSignOut: () => undefined,
        }),
    };
  }
}

/**
 * The shared data that the page has kept on the device (4.6), as text: a page opens without a
 * connection once it is there.
 */
export async function keptShared(userId: string): Promise<string> {
  return JSON.stringify(await openSyncDatabase(userId).table('shared').toArray());
}

/** The student comes back to this page after their other device has sent what it saved. */
export async function comeBack(otherDevice: Device): Promise<void> {
  await syncAll(otherDevice);
  window.dispatchEvent(new Event('focus'));
}

/**
 * A student with one subject, or one for each name, signed in on this document's browser too, with
 * a page of theirs. `subjectId` is the first one's.
 */
export async function studentWithPage(...names: string[]) {
  const [first = 'DSA', ...more] = names;
  const { browser: _, device, subjects, ...account } = await onboardedStudent(first, ...more);
  const browser = new PageBrowser();
  await signIn(browser, account);
  const [{ id: subjectId } = { id: '' }] = subjects;
  return { account, browser, device, subjects, subjectId, page: await browser.load(device.userId) };
}
