'use client';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { useEffect, useId, useRef, useState } from 'react';
import { forgetAppearance } from '../../../lib/appearance/appearance';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { signOutAction, signOutEverywhereAction, type AuthResult } from '../../auth';
import { fill, helpHref, type AccountCopy, type SettingsCode } from '../copy';

// Settings › Account (AUTH-F-006, spec 4.4.9): sign out on this device, or everywhere. First a
// final push; if changes are still waiting, the student is warned (SYNC-205) and decides. Then
// sync stops in every tab (the others leave for /sign-in), the device database is deleted once no
// engine has it open, the server ends the session, this tab forgets the appearance copy and its
// session storage, and the page loads /sign-in afresh, so nothing of the user stays in memory.
// If the server can't end it, sync starts again and the database fills from the server.

type Kind = 'local' | 'everywhere';

type State =
  | { step: 'idle' }
  | { step: 'busy'; kind: Kind }
  | { step: 'confirm'; kind: Kind; unsynced: number }
  | { step: 'failed'; code: SettingsCode }
  | { step: 'offline' };

function report(error: unknown): void {
  void import('../../../lib/sentry/report')
    .then(({ reportError }) => {
      reportError(error, 'SYS-900');
    })
    .catch(() => undefined);
}

function forgetSession(): void {
  forgetAppearance();
  try {
    window.sessionStorage.clear();
  } catch {
    // Storage is off: there is nothing in it.
  }
}

export interface AccountActionsProps {
  copy: AccountCopy;
  /** Where the browser goes once signed out; a full load (tests pass their own). */
  onSignedOut?: () => void;
}

export function AccountActions({
  copy,
  onSignedOut = () => {
    window.location.replace('/sign-in');
  },
}: AccountActionsProps) {
  const device = useDeviceSync();
  const [state, setState] = useState<State>({ step: 'idle' });
  const ids = useId();
  const warning = useRef<HTMLDivElement>(null);
  const triggers = useRef<Record<Kind, HTMLButtonElement | null>>({
    local: null,
    everywhere: null,
  });
  const confirming = state.step === 'confirm';

  // The warning takes focus when it opens, so the keyboard and screen readers land on it.
  useEffect(() => {
    if (confirming) warning.current?.focus();
  }, [confirming]);

  async function signOut(kind: Kind, confirmed: boolean): Promise<void> {
    // The server must end the session, so there is no signing out offline.
    if (!navigator.onLine) {
      setState({ step: 'offline' });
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
      report(error);
      device.rejoin();
      setState({ step: 'failed', code: 'SYS-900' });
      return;
    }
    let result: AuthResult;
    try {
      result = kind === 'everywhere' ? await signOutEverywhereAction() : await signOutAction();
    } catch (error) {
      // The action couldn't be reached (the connection dropped).
      report(error);
      result = { ok: false, code: 'SYS-900' };
    }
    if (result.ok) {
      forgetSession();
      onSignedOut();
      return;
    }
    device.rejoin();
    setState({ step: 'failed', code: result.code === 'SYS-500' ? 'SYS-500' : 'SYS-900' });
  }

  const busy = state.step === 'busy';
  const lost =
    state.step === 'confirm'
      ? state.unsynced === 1
        ? copy.confirm.lostOne
        : fill(copy.confirm.lostMany, {
            count: new Intl.NumberFormat('en-IN').format(state.unsynced),
          })
      : '';

  function action(kind: Kind) {
    const text = kind === 'local' ? copy.signOut : copy.everywhere;
    const titleId = `${ids}-${kind}`;
    return (
      <Card as="section" aria-labelledby={titleId} className="flex flex-col gap-3">
        <h2 id={titleId} className="text-h3">
          {text.title}
        </h2>
        <p className="text-ink-2">{text.text}</p>
        <Button
          ref={(element) => {
            triggers.current[kind] = element;
          }}
          variant={kind === 'local' ? 'secondary' : 'danger'}
          className="self-start"
          loading={busy && state.kind === kind}
          disabled={(busy || confirming) && state.kind !== kind}
          onClick={() => {
            void signOut(kind, false);
          }}
        >
          {text.action}
        </Button>
        {state.step === 'confirm' && state.kind === kind && (
          <div ref={warning} role="alert" tabIndex={-1} className="flex flex-col gap-3">
            <ErrorNote
              message={copy.errors['SYNC-205']}
              code="SYNC-205"
              report={{ href: helpHref('SYNC-205'), label: copy.reportProblem }}
            />
            <p>{lost}</p>
            <p className="font-semibold">{copy.confirm.question}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="danger"
                onClick={() => {
                  // This button goes with the warning: focus waits on the busy one instead.
                  triggers.current[kind]?.focus();
                  void signOut(kind, true);
                }}
              >
                {copy.confirm.go}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  setState({ step: 'idle' });
                  triggers.current[kind]?.focus();
                }}
              >
                {copy.confirm.cancel}
              </Button>
            </div>
          </div>
        )}
      </Card>
    );
  }

  return (
    <>
      {action('local')}
      {action('everywhere')}
      {state.step === 'offline' && (
        <p role="alert" className="rounded-16 bg-warn/12 p-4">
          {copy.offline}
        </p>
      )}
      {state.step === 'failed' && (
        <ErrorNote
          announce
          message={copy.errors[state.code]}
          code={state.code}
          report={{ href: helpHref(state.code), label: copy.reportProblem }}
        />
      )}
    </>
  );
}
