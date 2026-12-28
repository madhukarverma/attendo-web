'use client';
import { useState } from 'react';
import { forgetAppearance } from '../../../lib/appearance/appearance';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { signOutAction, signOutEverywhereAction, type AuthResult } from '../../auth';

// Signing out (AUTH-F-006, spec 4.4.9), from Settings › Account and from the avatar's menu. First a
// final push; if changes are still waiting, the student is warned (SYNC-205) and decides. Then
// sync stops in every tab (the others leave for /sign-in), the device database is deleted once no
// engine has it open, the server ends the session, this tab forgets the appearance copy and its
// session storage, and the page loads /sign-in afresh, so nothing of the user stays in memory.
// If the server can't end it, sync starts again and the database fills from the server.

/** On this device, or on every one. */
export type SignOutKind = 'local' | 'everywhere';

type SignOutState =
  | { step: 'idle' }
  | { step: 'busy' | 'offline'; kind: SignOutKind }
  | { step: 'confirm'; kind: SignOutKind; unsynced: number }
  | { step: 'failed'; kind: SignOutKind; code: 'SYS-500' | 'SYS-900' };

export interface SignOut {
  state: SignOutState;
  start(kind: SignOutKind): void;
  /** "Sign out anyway", for the warning. */
  confirm(): void;
  /** Takes the warning, or what went wrong, away. */
  forget(): void;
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

export function useSignOut(onSignedOut: () => void = loadSignIn): SignOut {
  const device = useDeviceSync();
  const [state, setState] = useState<SignOutState>({ step: 'idle' });

  async function signOut(kind: SignOutKind, confirmed: boolean): Promise<void> {
    // The server must end the session, so there is no signing out offline.
    if (!navigator.onLine) {
      setState({ step: 'offline', kind });
      return;
    }
    setState({ step: 'busy', kind });
    try {
      const store = await import('../sign-out-store');
      if (!confirmed) {
        const check = await store.checkSignOut(device.userId);
        if (check.warning !== null) {
          setState({ step: 'confirm', kind, unsynced: check.unsynced });
          return;
        }
      }
      await device.leave(() => store.clearDevice(device.userId));
    } catch (error) {
      reportLazily(error);
      device.rejoin();
      setState({ step: 'failed', kind, code: 'SYS-900' });
      return;
    }
    let result: AuthResult;
    try {
      result = kind === 'everywhere' ? await signOutEverywhereAction() : await signOutAction();
    } catch (error) {
      // The action couldn't be reached (the connection dropped).
      reportLazily(error);
      result = { ok: false, code: 'SYS-900' };
    }
    if (result.ok) {
      forgetSession();
      onSignedOut();
      return;
    }
    device.rejoin();
    setState({ step: 'failed', kind, code: result.code === 'SYS-500' ? 'SYS-500' : 'SYS-900' });
  }

  return {
    state,
    start(kind) {
      if (state.step !== 'busy') void signOut(kind, false);
    },
    confirm() {
      if (state.step === 'confirm') void signOut(state.kind, true);
    },
    forget() {
      if (state.step !== 'busy') setState({ step: 'idle' });
    },
  };
}
