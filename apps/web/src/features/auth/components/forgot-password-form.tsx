'use client';
import { Button } from '@attendo/ui/components/button';
import { useState, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { useBotCheck } from '../hooks/use-bot-check';
import { useEmail } from '../hooks/use-email';
import { forgotPasswordAction } from '../server/actions';
import { invalidInput } from '../server/result';
import { EmailField } from './email-field';
import type { FieldsCopy } from './copy';
import { FormError } from './form-error';
import { Turnstile } from './turnstile';

// AUTH-F-004: the email and Turnstile. The answer is always "If an account exists, we've sent a
// link" (no account enumeration, AUTH-F-008); only the security check and the rate limit can
// fail, and they fail the same way for every address.

export interface ForgotPasswordFormProps {
  copy: FieldsCopy;
  submitLabel: string;
  sentMessage: string;
  turnstileSiteKey: string;
}

export function ForgotPasswordForm({
  copy,
  submitLabel,
  sentMessage,
  turnstileSiteKey,
}: ForgotPasswordFormProps) {
  const { pending, failure, run } = useAuthSubmit();
  const { check, waiting } = useBotCheck();
  const { email, setEmail } = useEmail();
  const [sent, setSent] = useState(false);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    check.submit(event, run, async (turnstileToken) => {
      const { forgotPasswordSchema } = await loadSchemas();
      const parsed = forgotPasswordSchema.safeParse({ email, turnstileToken });
      if (!parsed.success) return invalidInput(parsed.error);
      const result = await forgotPasswordAction(parsed.data);
      if (result.ok) setSent(true);
      return result;
    });
  }

  if (sent) {
    return (
      <p role="status" className="rounded-16 bg-surface-2 p-4">
        {sentMessage}
      </p>
    );
  }

  return (
    <Form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <EmailField copy={copy} value={email} onChange={setEmail} />
      <Turnstile siteKey={turnstileSiteKey} label={copy.securityCheck} check={check} />
      <FormError copy={copy} failure={failure} />
      <Button type="submit" className="w-full" loading={pending || waiting}>
        {submitLabel}
      </Button>
    </Form>
  );
}
