'use client';
import { Button } from '@attendo/ui/components/button';
import { useEffect, useState, useSyncExternalStore, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { resendVerificationAction } from '../server/actions';
import { invalidInput } from '../server/result';
import { EmailField } from './email-field';
import type { FieldsCopy } from './copy';
import { FormError } from './form-error';
import { rememberedEmail } from './remembered-email';

// AUTH-F-003: "Resend email" on /verify-email. The address comes from the sign-up in this tab,
// or the student types it. The server allows 1 a minute and 5 a day (SYS-429 past that), and
// answers the same whether or not the address has an account; the button waits a minute after
// each send, so the first limit is rarely met. The sign-up sent one too, so a tab that remembers
// its address waits a minute from when the page opens.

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
  const [justOpened, setJustOpened] = useState(true);
  const email = typed ?? remembered;
  const held = waiting || (justOpened && remembered !== '' && email === remembered);

  useEffect(() => {
    const timer = setTimeout(() => {
      setJustOpened(false);
    }, RESEND_WAIT_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (held) return;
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
    <Form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <EmailField copy={copy} value={email} onChange={setTyped} />
      <FormError copy={copy} failure={failure} />
      {(sent || held) && (
        <div role="status" className="flex flex-col gap-1 rounded-16 bg-surface-2 p-4 text-small">
          {sent && <p>{sentMessage}</p>}
          {held && <p>{waitMessage}</p>}
        </div>
      )}
      <Button
        type="submit"
        variant="secondary"
        className="w-full"
        loading={pending}
        disabled={held}
      >
        {submitLabel}
      </Button>
    </Form>
  );
}
