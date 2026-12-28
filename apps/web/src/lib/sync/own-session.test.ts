import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { later } from '../../test/later';

// Spec 4.4.9: a page opens the data of its own student only while the browser's session is theirs,
// or was when it ended.

const ASHA = '0194f3a2-7c1e-7d3b-9a4f-0000000000a1';
const RAVI = '0194f3a2-7c1e-7d3b-9a4f-0000000000b2';

const cookie = vi.hoisted((): { userId: string | null } => ({ userId: null }));
vi.mock('../supabase/session-user', () => ({ sessionUserId: () => cookie.userId }));
const forgetPages = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('../pwa/forget-pages', () => ({ forgetPages }));

let tabStorage: Map<string, string>;
const location = {
  pathname: '/app/classes',
  search: '?day=2026-09-15',
  reload: vi.fn(),
  replace: vi.fn(),
};

/** One load of a page in the tab: the tab's storage lasts, the page's own memory doesn't. */
async function loadPage() {
  vi.resetModules();
  return import('./own-session');
}

beforeEach(() => {
  tabStorage = new Map();
  vi.stubGlobal('window', {
    location,
    sessionStorage: {
      getItem: (key: string) => tabStorage.get(key) ?? null,
      setItem: (key: string, value: string) => tabStorage.set(key, value),
      removeItem: (key: string) => tabStorage.delete(key),
    },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const SIGN_IN = '/sign-in?next=%2Fapp%2Fclasses%3Fday%3D2026-09-15';

describe("4.4.9 whether a page is the signed-in student's", () => {
  it('is, with their session', async () => {
    cookie.userId = ASHA;
    const { holdsSession } = await loadPage();
    expect(holdsSession(ASHA)).toBe(true);
    expect(location.reload).not.toHaveBeenCalled();
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('still is when their session ended while the page was open: marks are saved here', async () => {
    cookie.userId = ASHA;
    const { holdsSession } = await loadPage();
    holdsSession(ASHA);
    cookie.userId = null;
    expect(holdsSession(ASHA)).toBe(true);
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('also for a second student who signed in without a new page load', async () => {
    cookie.userId = ASHA;
    const { holdsSession } = await loadPage();
    holdsSession(ASHA);
    // Asha's session ended, a link led to /sign-in, and Ravi signed in there.
    cookie.userId = RAVI;
    expect(holdsSession(RAVI)).toBe(true);
    cookie.userId = null;
    expect(holdsSession(RAVI)).toBe(true);
    expect(holdsSession(ASHA)).toBe(false);
  });

  it('is nobody any more once they sign out here, until that fails', async () => {
    cookie.userId = ASHA;
    const { closePage, holdsSession, reopenPage } = await loadPage();
    holdsSession(ASHA);
    closePage();
    expect(holdsSession(ASHA)).toBe(false);
    // Whoever closed the page sends it on.
    expect(location.reload).not.toHaveBeenCalled();
    expect(location.replace).not.toHaveBeenCalled();
    expect(reopenPage()).toBe(true);
    expect(holdsSession(ASHA)).toBe(true);
  });

  it('is nobody any more, for good, once they sign out in another tab', async () => {
    cookie.userId = ASHA;
    const { closePage, holdsSession, leavePage, reopenPage } = await loadPage();
    holdsSession(ASHA);
    leavePage();
    // A sign-out of its own that was under way fails now, and mustn't start it again.
    closePage();
    expect(reopenPage()).toBe(false);
    expect(holdsSession(ASHA)).toBe(false);
    expect(location.reload).not.toHaveBeenCalled();
    expect(location.replace).not.toHaveBeenCalled();
  });

  it('a page that never had a session leaves for /sign-in, once, and comes back after it', async () => {
    cookie.userId = null;
    const { holdsSession } = await loadPage();
    expect(holdsSession(ASHA)).toBe(false);
    expect(holdsSession(ASHA)).toBe(false);
    expect(location.replace).toHaveBeenCalledTimes(1);
    expect(location.replace).toHaveBeenCalledWith(SIGN_IN);
    expect(location.reload).not.toHaveBeenCalled();
    // They may be the ones who come back.
    expect(forgetPages).not.toHaveBeenCalled();
  });

  it("another student's session: the kept pages go, then the page loads again, as theirs", async () => {
    cookie.userId = ASHA;
    const before = await loadPage();
    before.holdsSession(ASHA);
    cookie.userId = RAVI;
    const gone = later();
    forgetPages.mockReturnValueOnce(gone.promise);
    expect(before.holdsSession(ASHA)).toBe(false);
    // A kept copy would answer it on a slow connection, for Asha again (4.8).
    expect(forgetPages).toHaveBeenCalledTimes(1);
    expect(location.reload).not.toHaveBeenCalled();
    gone.settle(undefined);
    await vi.waitFor(() => {
      expect(location.reload).toHaveBeenCalledTimes(1);
    });
    expect(location.replace).not.toHaveBeenCalled();
    expect(before.reopenPage()).toBe(false);

    // The server now renders it for Ravi, and a later change of student loads it again too.
    const theirs = await loadPage();
    expect(theirs.holdsSession(RAVI)).toBe(true);
    cookie.userId = ASHA;
    expect(theirs.holdsSession(RAVI)).toBe(false);
    await vi.waitFor(() => {
      expect(location.reload).toHaveBeenCalledTimes(2);
    });
  });

  it('a page that comes back as the wrong student again leaves for /sign-in, never in a loop', async () => {
    cookie.userId = RAVI;
    const first = await loadPage();
    first.holdsSession(ASHA);
    await vi.waitFor(() => {
      expect(location.reload).toHaveBeenCalledTimes(1);
    });
    const again = await loadPage();
    expect(again.holdsSession(ASHA)).toBe(false);
    await vi.waitFor(() => {
      expect(location.replace).toHaveBeenCalledWith(SIGN_IN);
    });
    expect(location.reload).toHaveBeenCalledTimes(1);
  });

  it('with storage off it can note no reload, so it goes to /sign-in at once', async () => {
    const refused = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.stubGlobal('window', {
      location,
      sessionStorage: { getItem: refused, setItem: refused, removeItem: refused },
    });
    cookie.userId = RAVI;
    const { holdsSession } = await loadPage();
    expect(holdsSession(RAVI)).toBe(true);
    expect(holdsSession(ASHA)).toBe(false);
    await vi.waitFor(() => {
      expect(location.replace).toHaveBeenCalledWith(SIGN_IN);
    });
    expect(location.reload).not.toHaveBeenCalled();
  });
});
