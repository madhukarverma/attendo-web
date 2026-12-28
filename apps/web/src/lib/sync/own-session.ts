import { forgetPages } from '../pwa/forget-pages';
import { signInFor } from '../routing/access';
import { sessionUserId } from '../supabase/session-user';

// Whose page this is (spec 4.4.9). A session can end without a sign-out, and another student can
// then sign in on the same browser while a page of the first one is still there: open in a tab, or
// kept for offline use (4.8). So whatever opens the device's data asks here first, and the app
// shell asks again when the tab comes back into view (sync-provider.tsx). The page's student is
// compared with the one in the session cookie, expired or not, which needs no connection:
// - the same: go on;
// - another student's session: the copies kept for offline use go, since a slow connection would
//   bring this page back from them, and the page loads again, as theirs;
// - no session: a page that never had one opens /sign-in, but one whose session ended while it was
//   open goes on, so what the student marks is still saved on this device.

/** Kept in the tab while it loads again, so a page can never do that over and over. */
const RELOADED_KEY = 'attendo-reloaded';

/** Whose session this page has last seen: signing in as another student needs no new load. */
let held: string | null = null;
/** Nothing of the student's is opened here any more: while they sign out, or for good. */
let closed: 'signing out' | 'leaving' | null = null;

/** 4.4.9: their data has gone from this device, and the server is about to end the session. */
export function closePage(): void {
  closed ??= 'signing out';
}

/** Another tab has signed the student out, or the session isn't theirs: another page is loading. */
export function leavePage(): void {
  closed = 'leaving';
}

/** The sign-out failed. Says whether the page goes on: not when it is leaving all the same. */
export function reopenPage(): boolean {
  if (closed !== 'leaving') closed = null;
  return closed === null;
}

/** Notes the reload; false when the tab has just made one, or can't note it. */
function firstReload(): boolean {
  try {
    if (window.sessionStorage.getItem(RELOADED_KEY) !== null) return false;
    window.sessionStorage.setItem(RELOADED_KEY, '1');
    return true;
  } catch {
    return false;
  }
}

function leave(current: string | null): void {
  leavePage();
  const { location } = window;
  const signIn = () => {
    location.replace(signInFor(`${location.pathname}${location.search}`));
  };
  if (current === null) {
    signIn();
    return;
  }
  void forgetPages().then(() => {
    if (firstReload()) location.reload();
    else signIn();
  });
}

/** Whether this page may open the data of its student. If not, the page is leaving. */
export function holdsSession(userId: string): boolean {
  if (closed !== null) return false;
  const current = sessionUserId();
  if (current === userId) {
    if (held !== userId) {
      held = userId;
      try {
        window.sessionStorage.removeItem(RELOADED_KEY);
      } catch {
        // Storage is off: there is nothing in it.
      }
    }
    return true;
  }
  if (current === null && held === userId) return true;
  leave(current);
  return false;
}
