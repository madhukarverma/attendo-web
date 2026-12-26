'use client';
import { Button } from '@attendo/ui/components/button';
import { TextField } from '@attendo/ui/components/text-field';
import { useState, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { isRedirectError, loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { useEmail } from '../hooks/use-email';
import { signInAction } from '../server/actions';
import { fail, type AuthResult } from '../server/result';
import { EmailField } from './email-field';
import type { FieldsCopy, ShownCode } from './copy';
import { FormError } from './form-error';
import { GoogleButton } from './google-button';
import { OrDivider } from './or-divider';
import { forgetEmail } from './remembered-email';

// AUTH-F-001, AUTH-F-008, AUTH-F-009: email and password, or Google. The schema checks the form
// in the browser first (4.6); the server answers AUTH-101 for a wrong email or password alike,
// so the screen can't say which one it was; it reminds everyone of Google, for an account made
// with it. A code in the address (from /auth/callback) shows until the next try.

export interface SignInFormProps {
  copy: FieldsCopy;
  submitLabel: string;
  /** Shown with AUTH-101. */
  googleHint: string;
  /** A safe path to open after sign-in (4.3). */
  next?: string;
  /** AUTH-103, AUTH-106 or AUTH-107 from /auth/callback. */
  initialError?: ShownCode;
}

export function SignInForm({ copy, submitLabel, googleHint, next, initialError }: SignInFormProps) {
  const { pending, failure, setFailure, run } = useAuthSubmit();
  const { email, setEmail } = useEmail();
  const [password, setPassword] = useState('');
  const [shown, setShown] = useState<ShownCode | null>(initialError ?? null);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setShown(null);
    run(async () => {
      const { signInSchema } = await loadSchemas();
      const input = { email, password, ...(next === undefined ? {} : { next }) };
      // A malformed email or an empty password: the server's answer for a wrong one.
      if (!signInSchema.safeParse(input).success) {
        return fail('AUTH-101', { fields: ['email', 'password'] });
      }
      let result: AuthResult;
      try {
        result = await signInAction(input);
      } catch (error) {
        // A redirect is the action's success.
        if (isRedirectError(error)) forgetEmail();
        throw error;
      }
      if (result.ok) forgetEmail();
      return result;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <EmailField copy={copy} value={email} onChange={setEmail} />
        <TextField
          label={copy.password}
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={1_000}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <FormError
          copy={copy}
          failure={failure ?? (shown === null ? null : { code: shown })}
          action={
            failure?.code === 'AUTH-101' ? (
              <p className="w-full text-small">{googleHint}</p>
            ) : undefined
          }
        />
        <Button type="submit" className="w-full" loading={pending}>
          {submitLabel}
        </Button>
      </Form>
      <OrDivider label={copy.or} />
      <GoogleButton
        label={copy.google}
        next={next}
        onUnavailable={() => {
          setFailure(null);
          setShown('AUTH-107');
        }}
      />
    </div>
  );
}
