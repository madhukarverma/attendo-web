'use client';
import { Button } from '@attendo/ui/components/button';
import { TextField } from '@attendo/ui/components/text-field';
import { useRouter } from 'next/navigation';
import { useState, type SubmitEvent } from 'react';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { signUpAction } from '../server/actions';
import { fail, invalidInput } from '../server/result';
import { ConsentFields } from './consent-fields';
import type { ConsentCopy, FieldsCopy } from './copy';
import { FormError } from './form-error';
import { GoogleButton } from './google-button';
import { OrDivider } from './or-divider';
import { PasswordField } from './password-field';
import { rememberEmail } from './remembered-email';
import { Turnstile } from './turnstile';

// AUTH-F-001, AUTH-F-002, AUTH-F-008, PRV-P-002: name, email, password with the meter, the 18+
// confirmation, the terms, and Turnstile. The schema checks the form first (4.6). Whether the
// address is new or already has an account, success looks the same: /verify-email.

export interface SignUpFormProps {
  copy: FieldsCopy;
  consent: ConsentCopy;
  submitLabel: string;
  turnstileSiteKey: string;
}

export function SignUpForm({ copy, consent, submitLabel, turnstileSiteKey }: SignUpFormProps) {
  const router = useRouter();
  const { pending, failure, setFailure, run } = useAuthSubmit();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [resetKey, setResetKey] = useState(0);
  const [googleDown, setGoogleDown] = useState(false);
  const passwordProblem =
    failure?.code === 'AUTH-104' ? (failure.breached ? 'breached' : 'rules') : null;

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
      const result = await signUpAction(parsed.data);
      if (result.ok) {
        rememberEmail(parsed.data.email);
        router.push('/verify-email');
      } else {
        // The token was spent on this try.
        setResetKey((key) => key + 1);
      }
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
      <form className="flex flex-col gap-4" onSubmit={onSubmit}>
        <TextField
          label={copy.displayName}
          name="displayName"
          autoComplete="name"
          required
          minLength={2}
          maxLength={60}
          value={displayName}
          helper={copy.displayNameHelper}
          onChange={(event) => {
            setDisplayName(event.target.value);
          }}
        />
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
        <PasswordField
          copy={copy}
          label={copy.password}
          value={password}
          onChange={setPassword}
          problem={passwordProblem}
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
          failure={
            passwordProblem === null
              ? (failure ?? (googleDown ? { code: 'AUTH-107' } : null))
              : null
          }
        />
        <Button type="submit" className="w-full" loading={pending}>
          {submitLabel}
        </Button>
      </form>
    </div>
  );
}
