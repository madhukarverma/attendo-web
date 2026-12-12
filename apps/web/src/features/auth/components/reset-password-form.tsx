'use client';
import { Button } from '@attendo/ui/components/button';
import Link from 'next/link';
import { useState, type SubmitEvent } from 'react';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { resetPasswordAction } from '../server/actions';
import { invalidInput } from '../server/result';
import { TEXT_LINK, type FieldsCopy } from './copy';
import { FormError } from './form-error';
import { PasswordField } from './password-field';

// AUTH-F-004: the new password, with the AUTH-F-001 rules, the meter and the breach check. The
// recovery link signed the visitor in; without that session the server answers AUTH-103, and
// the note offers a new link. On success every other session ends and /app opens.

export interface ResetPasswordFormProps {
  copy: FieldsCopy;
  submitLabel: string;
  newLinkLabel: string;
}

export function ResetPasswordForm({ copy, submitLabel, newLinkLabel }: ResetPasswordFormProps) {
  const { pending, failure, run } = useAuthSubmit();
  const [password, setPassword] = useState('');
  const passwordProblem =
    failure?.code === 'AUTH-104' ? (failure.breached ? 'breached' : 'rules') : null;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    run(async () => {
      const { resetPasswordSchema } = await loadSchemas();
      const parsed = resetPasswordSchema.safeParse({ password });
      if (!parsed.success) return invalidInput(parsed.error);
      return resetPasswordAction(parsed.data);
    });
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <PasswordField
        copy={copy}
        label={copy.newPassword}
        value={password}
        onChange={setPassword}
        problem={passwordProblem}
      />
      <FormError
        copy={copy}
        failure={passwordProblem === null ? failure : null}
        action={
          failure?.code === 'AUTH-103' ? (
            <Link href="/forgot-password" className={TEXT_LINK}>
              {newLinkLabel}
            </Link>
          ) : undefined
        }
      />
      <Button type="submit" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
