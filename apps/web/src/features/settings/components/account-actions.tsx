'use client';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import { useId, useRef } from 'react';
import type { AccountCopy } from '../copy';
import { useSignOut, type SignOutKind } from '../hooks/use-sign-out';
import { SignOutNote } from './sign-out-note';

// Settings › Account (AUTH-F-006): the two ways to sign out, each with what stands in its way.

export interface AccountActionsProps {
  copy: AccountCopy;
  /** Where the browser goes once signed out (tests pass their own). */
  onSignedOut?: () => void;
}

export function AccountActions({ copy, onSignedOut }: AccountActionsProps) {
  const signOut = useSignOut(onSignedOut);
  const { state } = signOut;
  const ids = useId();
  const buttons = useRef<Record<SignOutKind, HTMLButtonElement | null>>({
    local: null,
    everywhere: null,
  });
  // The other way waits for this one's end, or for the student's answer.
  const taken = state.step === 'busy' || state.step === 'confirm';

  function action(kind: SignOutKind) {
    const text = kind === 'local' ? copy.signOut : copy.everywhere;
    const titleId = `${ids}-${kind}`;
    const chosen = state.step !== 'idle' && state.kind === kind;
    return (
      <Card as="section" aria-labelledby={titleId} className="flex flex-col gap-3">
        <h2 id={titleId} className="text-h3">
          {text.title}
        </h2>
        <p className="text-ink-2">{text.text}</p>
        <Button
          ref={(element) => {
            buttons.current[kind] = element;
          }}
          variant={kind === 'local' ? 'secondary' : 'danger'}
          className="self-start"
          loading={chosen && state.step === 'busy'}
          disabled={taken && !chosen}
          onClick={() => {
            signOut.start(kind);
          }}
        >
          {text.action}
        </Button>
        {chosen && (
          <SignOutNote
            copy={copy}
            signOut={signOut}
            refocus={() => {
              buttons.current[kind]?.focus();
            }}
          />
        )}
      </Card>
    );
  }

  return (
    <>
      {action('local')}
      {action('everywhere')}
    </>
  );
}
