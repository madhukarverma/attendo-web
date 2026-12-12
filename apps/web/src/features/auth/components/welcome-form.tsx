'use client';
import { Button } from '@attendo/ui/components/button';
import { TextField } from '@attendo/ui/components/text-field';
import { useState, type SubmitEvent } from 'react';
import { loadSchemas, useAuthSubmit } from '../hooks/use-auth-submit';
import { recordConsentAction } from '../server/actions';
import { invalidInput } from '../server/result';
import { ConsentFields } from './consent-fields';
import type { ConsentCopy, FieldsCopy } from './copy';
import { FormError } from './form-error';

// AUTH-F-002 and PRV-P-002: /welcome ("Before you start") for Google sign-ups. The name starts
// as the one Google gave; the 18+ confirmation and the terms are required. The server records
// them once (record_consent) and opens onboarding.

export interface WelcomeFormProps {
  copy: FieldsCopy;
  consent: ConsentCopy;
  submitLabel: string;
  /** The name from the Google account, or empty. */
  suggestedName: string;
}

export function WelcomeForm({ copy, consent, submitLabel, suggestedName }: WelcomeFormProps) {
  const { pending, failure, run } = useAuthSubmit();
  const [displayName, setDisplayName] = useState(suggestedName);
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    run(async () => {
      const { consentSchema } = await loadSchemas();
      const parsed = consentSchema.safeParse({ displayName, ageConfirmed, termsAccepted });
      if (!parsed.success) return invalidInput(parsed.error);
      return recordConsentAction(parsed.data);
    });
  }

  return (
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
      <ConsentFields
        copy={consent}
        ageConfirmed={ageConfirmed}
        termsAccepted={termsAccepted}
        onAgeConfirmed={setAgeConfirmed}
        onTermsAccepted={setTermsAccepted}
      />
      <FormError copy={copy} failure={failure} />
      <Button type="submit" className="w-full" loading={pending}>
        {submitLabel}
      </Button>
    </form>
  );
}
