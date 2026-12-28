'use client';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { useEffect, useRef } from 'react';
import { fill, helpHref } from '../../../lib/copy';
import type { SignOutCopy } from '../copy';
import type { SignOut } from '../hooks/use-sign-out';

export interface SignOutNoteProps {
  copy: SignOutCopy;
  signOut: SignOut;
  /** Puts the focus on the button that signs out: the warning takes its own buttons with it. */
  refocus: () => void;
}

/**
 * What stands in the way of signing out (4.4.9): changes that would be lost, for the student to
 * decide, no connection, or an error.
 */
export function SignOutNote({ copy, signOut, refocus }: SignOutNoteProps) {
  const { state } = signOut;
  const warning = useRef<HTMLDivElement>(null);
  const confirming = state.step === 'confirm';

  // The warning takes focus when it opens, so the keyboard and screen readers land on it.
  useEffect(() => {
    if (confirming) warning.current?.focus();
  }, [confirming]);

  if (state.step === 'offline') {
    return (
      <p role="alert" className="rounded-16 bg-warn/12 p-4">
        {copy.offline}
      </p>
    );
  }
  if (state.step === 'failed') {
    return (
      <ErrorNote
        announce
        message={copy.errors[state.code]}
        code={state.code}
        report={{ href: helpHref(state.code), label: copy.reportProblem }}
      />
    );
  }
  if (state.step !== 'confirm') return null;
  return (
    <div ref={warning} role="alert" tabIndex={-1} className="flex flex-col gap-3">
      <ErrorNote
        message={copy.errors['SYNC-205']}
        code="SYNC-205"
        report={{ href: helpHref('SYNC-205'), label: copy.reportProblem }}
      />
      <p>
        {state.unsynced === 1
          ? copy.confirm.lostOne
          : fill(copy.confirm.lostMany, {
              count: new Intl.NumberFormat('en-IN').format(state.unsynced),
            })}
      </p>
      <p className="font-semibold">{copy.confirm.question}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="danger"
          onClick={() => {
            refocus();
            signOut.confirm();
          }}
        >
          {copy.confirm.go}
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            signOut.forget();
            refocus();
          }}
        >
          {copy.confirm.cancel}
        </Button>
      </div>
    </div>
  );
}
