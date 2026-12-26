'use client';
import { Button } from '@attendo/ui/components/button';
import { useState, type ReactNode, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { signUpAction } from '../server/actions';
import { fail, invalidInput } from '../server/result';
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
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [googleDown, setGoogleDown] = useState(false);
  const passwordShown = passwordProblem(failure) !== null;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setGoogleDown(false);
    run(async () => {
      if (token === null) return fail('AUTH-108', { fields: ['turnstileToken'] });
      const { signUpSchema } = await loadSchemas();
      const parsed = signUpSchema.safeParse({
        email,
        password,
        displayName,
        ageConfirmed,
        termsAccepted,
        turnstileToken: token,
      });
      if (!parsed.success) return invalidInput(parsed.error);
      // For the field on /verify-email, or on /sign-in when the address has an account.
      rememberEmail(parsed.data.email);
      const result = await signUpAction(parsed.data);
      // The token was spent on this try. (A success goes to /verify-email and never gets here.)
      setResetKey((key) => key + 1);
      return result;
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <GoogleButton
        label={copy.google}
        onUnavailable={() => {
          setFailure(null);
          setGoogleDown(true);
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
        <Turnstile
          siteKey={turnstileSiteKey}
          label={copy.securityCheck}
          onToken={setToken}
          resetKey={resetKey}
        />
        <FormError
          copy={copy}
          failure={passwordShown ? null : (failure ?? (googleDown ? { code: 'AUTH-107' } : null))}
          action={failure ? whatNow[failure.code] : undefined}
        />
        <Button type="submit" className="w-full" loading={pending}>
          {submitLabel}
        </Button>
      </Form>
    </div>
  );
}
