'use client';
import { createContext, use, useState, type ReactNode } from 'react';
import { forgetAppearance } from '../../../lib/appearance/appearance';
import { ANSWER_MS, inTime } from '../../../lib/in-time';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { siteAnswers } from '../../../lib/site-answers';
import { useDeviceSync, type DeviceSync } from '../../../lib/sync/sync-provider';
import { signOutAction, signOutEverywhereAction } from '../../auth';

// Signing out (AUTH-F-006, spec 4.4.9), from Settings › Account and from the avatar's menu: one for
// the whole page, so a second one can't start sync again while the first is ending the session.
// First the site must answer. Then a final push; if changes are still waiting, the student is warned
// (SYNC-205) and decides. Then sync stops in every tab (the others leave for /sign-in), the device
// database is deleted once no engine has it open, the server ends the session, this tab forgets the
// appearance copy and its session storage, and the page loads /sign-in afresh, so nothing of the
// user stays in memory. If the server can't end it, sync starts again and the database fills from
// the server.

/** On this device, or on every one. */
export type SignOutKind = 'local' | 'everywhere';

interface Asked {
  kind: SignOutKind;
  /** Where it was asked for, and so where the answer stands. */
  place: 'menu' | 'settings';
}

/** What stands in the way. */
type Obstacle =
  | { step: 'offline' }
  | { step: 'confirm'; unsynced: number }
  | { step: 'failed'; code: 'SYS-500' | 'SYS-900' };

export type SignOutState =
  | { step: 'idle' }
  | (Asked & { step: 'busy' })
  /** `seen`: it has been said on one page already. */
  | (Asked & Obstacle & { seen?: true });

export interface SignOut {
  state: SignOutState;
  /** Does nothing while one goes on. */
  start(asked: Asked): void;
  /** "Sign out anyway", for the warning. */
  confirm(): void;
  /** "Keep me signed in". */
  forget(): void;
}

const IDLE: SignOutState = { step: 'idle' };

/**
 * How it stands on another page, where the header tells of it. An answer goes with its page, but
 * the first one after it may have been on its way already when it came: there it is said again.
 */
function onNextPage(state: SignOutState): SignOutState {
  if (state.step === 'idle') return state;
  if (state.step === 'busy') return { ...state, place: 'menu' };
  return state.seen ? IDLE : { ...state, place: 'menu', seen: true };
}

function forgetSession(): void {
  forgetAppearance();
  try {
    window.sessionStorage.clear();
  } catch {
    // Storage is off: there is nothing in it.
  }
}

/**
 * A full load of /sign-in. The open page, without its session, leads to /sign-in?next= at the same
 * moment, also as a full load; in Safari that one can win.
 */
function loadSignIn(): void {
  window.location.replace('/sign-in');
}

/**
 * Null once the student is signed out. `agreed` is how many changes they have said may be lost.
 */
async function signOut(
  device: DeviceSync,
  kind: SignOutKind,
  agreed: number,
): Promise<Obstacle | null> {
  // The server must end the session, so there is no signing out without a connection: the device
  // would forget everything, and the student would still be signed in.
  if (!(await siteAnswers())) return { step: 'offline' };
  let left = false;
  try {
    const { leaveDevice } = await import('../sign-out-store');
    const unsynced = await leaveDevice(device, agreed);
    if (unsynced > 0) return { step: 'confirm', unsynced };
    left = true;
    const ended = kind === 'everywhere' ? signOutEverywhereAction() : signOutAction();
    const result = await inTime(ended, ANSWER_MS);
    if (result.ok) return null;
    device.rejoin();
    return { step: 'failed', code: result.code === 'SYS-500' ? 'SYS-500' : 'SYS-900' };
  } catch (error) {
    // The device's part failed, or the server couldn't be reached.
    reportLazily(error);
    if (left) device.rejoin();
    return { step: 'failed', code: 'SYS-900' };
  }
}

const SignOutContext = createContext<SignOut | null>(null);

/** Signing out, for a screen inside the app shell. */
export function useSignOut(): SignOut {
  const value = use(SignOutContext);
  if (value === null) throw new Error('useSignOut needs a SignOutProvider around it.');
  return value;
}

export interface SignOutProviderProps {
  /** The page shown now. */
  pathname: string;
  /** Where the browser goes once signed out (tests pass their own). */
  onSignedOut?: () => void;
  children: ReactNode;
}

export function SignOutProvider({
  pathname,
  onSignedOut = loadSignIn,
  children,
}: SignOutProviderProps) {
  const device = useDeviceSync();
  const [state, setState] = useState<SignOutState>(IDLE);
  const [page, setPage] = useState(pathname);
  if (page !== pathname) {
    setPage(pathname);
    setState(onNextPage(state));
  }

  async function run({ kind, place }: Asked, agreed: number): Promise<void> {
    setState({ kind, place, step: 'busy' });
    const obstacle = await signOut(device, kind, agreed);
    if (obstacle === null) {
      forgetSession();
      onSignedOut();
      return;
    }
    setState((now) => (now.step === 'busy' ? { ...now, ...obstacle } : now));
  }

  const value: SignOut = {
    state,
    start(asked) {
      if (state.step !== 'busy') void run(asked, 0);
    },
    confirm() {
      if (state.step === 'confirm') void run(state, state.unsynced);
    },
    forget() {
      setState(IDLE);
    },
  };
  return <SignOutContext value={value}>{children}</SignOutContext>;
}
