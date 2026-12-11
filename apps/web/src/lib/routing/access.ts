import { safeNextPath } from '../security/safe-next';

// Who may open which page (spec 4.3, SEC-S-005). The proxy uses this to redirect early; every
// server action and RPC still re-checks permissions (SEC-S-004).

/** Which rule a path follows. */
export type Access = 'public' | 'signedOut' | 'consent' | 'onboarding' | 'app' | 'console';

const SIGNED_OUT_SCREENS = new Set([
  '/sign-in',
  '/sign-up',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
]);

function isUnder(pathname: string, root: string): boolean {
  return pathname === root || pathname.startsWith(`${root}/`);
}

export function accessFor(pathname: string): Access {
  if (isUnder(pathname, '/app')) return 'app';
  if (isUnder(pathname, '/console')) return 'console';
  if (pathname === '/welcome') return 'consent';
  if (pathname === '/onboarding') return 'onboarding';
  if (SIGNED_OUT_SCREENS.has(pathname)) return 'signedOut';
  return 'public';
}

/** Dynamic pages render per request and carry a nonce (SEC-S-028); public pages are static. */
export function isDynamicAccess(access: Access): boolean {
  return access !== 'public';
}

/** What the proxy knows about the signed-in visitor. */
export interface Viewer {
  /** profiles.age_confirmed_at is set (AUTH-F-002). */
  consented: boolean;
  /** profiles.onboarded_at is set. */
  onboarded: boolean;
  /** Holds at least one platform role (section 7). */
  staff: boolean;
  /** The session passed a second factor (aal2), which the console needs (SEC-S-005). */
  mfa: boolean;
}

export type Decision = { kind: 'next' } | { kind: 'redirect'; to: string } | { kind: 'notFound' };

const NEXT: Decision = { kind: 'next' };

function redirect(to: string): Decision {
  return { kind: 'redirect', to };
}

/** `/sign-in?next=<this page>`, keeping the page only when it's a safe path. */
export function signInFor(pathWithQuery: string): string {
  const next = safeNextPath(pathWithQuery);
  return next ? `/sign-in?next=${encodeURIComponent(next)}` : '/sign-in';
}

/** `viewer` is null when nobody is signed in. */
export function decide(access: Access, pathWithQuery: string, viewer: Viewer | null): Decision {
  switch (access) {
    case 'public':
    case 'signedOut':
      // Stage 1 decides where a signed-in visitor on a sign-in screen goes (4.3 lists them as
      // "Signed out"; /reset-password is opened from an email link while signed in).
      return NEXT;
    case 'consent':
      if (!viewer) return redirect(signInFor(pathWithQuery));
      if (viewer.consented) return redirect(viewer.onboarded ? '/app' : '/onboarding');
      return NEXT;
    case 'onboarding':
      if (!viewer) return redirect(signInFor(pathWithQuery));
      if (!viewer.consented) return redirect('/welcome');
      if (viewer.onboarded) return redirect('/app');
      return NEXT;
    case 'app':
      if (!viewer) return redirect(signInFor(pathWithQuery));
      if (!viewer.consented) return redirect('/welcome');
      if (!viewer.onboarded) return redirect('/onboarding');
      return NEXT;
    case 'console':
      if (!viewer) return redirect(signInFor(pathWithQuery));
      if (!viewer.consented) return redirect('/welcome');
      // Not found rather than forbidden: the console doesn't announce itself.
      if (!viewer.staff || !viewer.mfa) return { kind: 'notFound' };
      return NEXT;
  }
}
