'use client';
import { Button } from '@attendo/ui/components/button';
import { TextField } from '@attendo/ui/components/text-field';
import { useState, type SubmitEvent } from 'react';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { forgotPasswordAction } from '../server/actions';
import { fail, invalidInput } from '../server/result';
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
  const [email, setEmail] = useState('');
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
          setEmail(event.target.value);
        }}
      />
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
    </form>
  );
}
