import { vi } from 'vitest';
import { parseCookies, serializeCookie } from '../src/lib/supabase/cookies';
import type { SyncSnapshot } from '@attendo/sync';
import { Browser } from './browser';

// The app's pages in a browser, as far as they need no screen: what the screens call to save, to
// follow and to sync the student's data, with a document, its cookies and the browser's device
// database. For test files that run in jsdom.

// The server's Supabase clients are in this process too, and here they take themselves for tabs of
// this browser, which tell each other of their sessions: without a channel nobody does. Then a page
// runs sync by itself, as it does in a browser that has none (coordinate.ts).
Object.assign(globalThis, { BroadcastChannel: undefined });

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
    const [subjects, settings, marks, account, shared, move, term, student, provider, sync] =
      await Promise.all([
        import('../src/features/onboarding/subject-store'),
        import('../src/features/academics/subject-store'),
        import('../src/features/attendance/mark-store'),
        import('../src/features/settings/sign-out-store'),
        import('../src/features/academics/student-data'),
        import('../src/features/academics/semester-move-store'),
        import('../src/features/attendance/hooks/use-term-marks'),
        import('../src/features/academics/hooks/use-student'),
        import('../src/lib/sync/sync-provider'),
        import('../src/lib/sync/coordinate'),
      ]);
    const heard: { snapshot: SyncSnapshot | null } = { snapshot: null };
    return {
      ...subjects,
      ...settings,
      ...marks,
      ...account,
      ...shared,
      ...move,
      /** What Classes and Home read (8.3, 8.4), and the shell around them. */
      useTermMarks: term.useTermMarks,
      useRefreshStudent: student.useRefreshStudent,
      SyncProvider: provider.SyncProvider,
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
