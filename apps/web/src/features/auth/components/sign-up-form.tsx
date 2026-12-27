'use client';
import { Button } from '@attendo/ui/components/button';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { useBotCheck } from '../hooks/use-bot-check';
import { signUpAction } from '../server/actions';
import { invalidInput } from '../server/result';
import { EmailField } from './email-field';
import { NameField } from './name-field';
import { ConsentFields } from './consent-fields';
import type { ConsentCopy, FieldsCopy, ShownCode } from './copy';
import { FormError } from './form-error';
import { GoogleButton } from './google-button';
import { OrDivider } from './or-divider';
import { PasswordField, passwordProblem } from './password-field';
import { rememberEmail } from './remembered-email';
import { Turnstile } from './turnstile';

// AUTH-F-001, AUTH-F-002, AUTH-F-008, PRV-P-002: name, email, password with the meter, the 18+
// confirmation, the terms, and Turnstile. The schema checks the form first (4.6). A new address
// goes on to /verify-email; one that has an account stays here, with the ways in (AUTH-110).

export interface SignUpFormProps {
  copy: FieldsCopy;
  consent: ConsentCopy;
  submitLabel: string;
  turnstileSiteKey: string;
  /** What to do about a failure, by its code: for AUTH-110, the ways into the account. */
  whatNow: Partial<Record<ShownCode, ReactNode>>;
}

export function SignUpForm({
  copy,
  consent,
  submitLabel,
  turnstileSiteKey,
  whatNow,
}: SignUpFormProps) {
  const { pending, failure, setFailure, run } = useAuthSubmit();
  const { check, waiting } = useBotCheck();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const passwordShown = passwordProblem(failure) !== null;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    check.submit(event, run, async (turnstileToken) => {
      const { signUpSchema } = await loadSchemas();
      const parsed = signUpSchema.safeParse({
        email,
        password,
        displayName,
        ageConfirmed,
        termsAccepted,
        turnstileToken,
      });
      if (!parsed.success) return invalidInput(parsed.error);
      // For the field on /verify-email, or on /sign-in when the address has an account.
      rememberEmail(parsed.data.email);
      return signUpAction(parsed.data);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <GoogleButton
        label={copy.google}
        onUnavailable={() => {
          setFailure({ code: 'AUTH-107' });
        }}
      />
      <OrDivider label={copy.or} />
      <Form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <NameField copy={copy} value={displayName} onChange={setDisplayName} />
        <EmailField copy={copy} value={email} onChange={setEmail} />
        <PasswordField
          copy={copy}
          label={copy.password}
          value={password}
          onChange={setPassword}
          failure={failure}
        />
        <ConsentFields
          copy={consent}
          ageConfirmed={ageConfirmed}
          termsAccepted={termsAccepted}
          onAgeConfirmed={setAgeConfirmed}
          onTermsAccepted={setTermsAccepted}
        />
        <Turnstile siteKey={turnstileSiteKey} label={copy.securityCheck} check={check} />
        <FormError
          copy={copy}
          failure={passwordShown ? null : failure}
          action={failure ? whatNow[failure.code] : undefined}
        />
        <Button type="submit" className="w-full" loading={pending || waiting}>
          {submitLabel}
        </Button>
      </Form>
    </div>
  );
}
