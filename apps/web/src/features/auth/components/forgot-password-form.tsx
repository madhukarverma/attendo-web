'use client';
import { Button } from '@attendo/ui/components/button';
import { useState, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { useEmail } from '../hooks/use-email';
import { forgotPasswordAction } from '../server/actions';
import { fail, invalidInput } from '../server/result';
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
  const { email, setEmail } = useEmail();
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [sent, setSent] = useState(false);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    run(async () => {
      if (token === null) return fail('AUTH-108', { fields: ['turnstileToken'] });
      const { forgotPasswordSchema } = await loadSchemas();
      const parsed = forgotPasswordSchema.safeParse({ email, turnstileToken: token });
      if (!parsed.success) return invalidInput(parsed.error);
      const result = await forgotPasswordAction(parsed.data);
      if (result.ok) setSent(true);
      else setResetKey((key) => key + 1);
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
      <Turnstile
        siteKey={turnstileSiteKey}
        label={copy.securityCheck}
        onToken={setToken}
        resetKey={resetKey}
      />
      <FormError copy={copy} failure={failure} />
      <Button type="submit" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </Form>
  );
}
