'use client';
import { Button } from '@attendo/ui/components/button';
import { TextField } from '@attendo/ui/components/text-field';
import { useState, useSyncExternalStore, type SubmitEvent } from 'react';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { resendVerificationAction } from '../server/actions';
import { invalidInput } from '../server/result';
import type { FieldsCopy } from './copy';
import { FormError } from './form-error';
import { rememberedEmail } from './remembered-email';

// AUTH-F-003: "Resend email" on /verify-email. The address comes from the sign-up in this tab,
// or the student types it. The server allows 1 a minute and 5 a day (SYS-429 past that), and
// answers the same whether or not the address has an account; the button waits a minute after
// each send so the first limit is rarely met.

export const RESEND_WAIT_MS = 60_000;

const noSubscription = () => () => undefined;

export interface ResendFormProps {
  copy: FieldsCopy;
  submitLabel: string;
  sentMessage: string;
  waitMessage: string;
}

export function ResendForm({ copy, submitLabel, sentMessage, waitMessage }: ResendFormProps) {
  const { pending, failure, run } = useAuthSubmit();
  // sessionStorage exists only in the browser: the server renders an empty field.
  const remembered = useSyncExternalStore(noSubscription, rememberedEmail, () => '');
  const [typed, setTyped] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [sent, setSent] = useState(false);
  const email = typed ?? remembered;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (waiting) return;
    run(async () => {
      const { resendVerificationSchema } = await loadSchemas();
      const parsed = resendVerificationSchema.safeParse({ email });
      if (!parsed.success) return invalidInput(parsed.error);
      const result = await resendVerificationAction(parsed.data);
      if (result.ok) {
        setSent(true);
        setWaiting(true);
        setTimeout(() => {
          setWaiting(false);
        }, RESEND_WAIT_MS);
      }
      return result;
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <TextField
        label={copy.email}
        name="email"
        type="email"
        autoComplete="email"
        required
        maxLength={254}
        value={email}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
      <FormError copy={copy} failure={failure} />
      {sent && (
        <div role="status" className="flex flex-col gap-1 rounded-16 bg-surface-2 p-4 text-small">
          <p>{sentMessage}</p>
          {waiting && <p>{waitMessage}</p>}
        </div>
      )}
      <Button
        type="submit"
        variant="secondary"
        className="w-full"
        loading={pending}
        disabled={waiting}
      >
        {submitLabel}
      </Button>
    </form>
  );
}
