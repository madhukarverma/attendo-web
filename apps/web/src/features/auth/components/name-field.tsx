'use client';
import { checkDisplayName, DISPLAY_NAME_MAX_LENGTH, DISPLAY_NAME_MIN_LENGTH } from '@attendo/core';
import { TextField } from '@attendo/ui/components/text-field';
import { useValidity, type CheckedFieldProps } from './field-validity';

// The name on sign-up and /welcome (AUTH-F-002): it must still be 2 characters once its spaces
// are tidied (clarification h), which `minLength` can't tell, so "  a  " stops in the browser.

function nameValid(value: string): boolean {
  return checkDisplayName(value).length === 0;
}

export function NameField({ copy, value, onChange }: CheckedFieldProps) {
  const ref = useValidity(value, nameValid, copy.displayNameInvalid);
  return (
    <TextField
      ref={ref}
      label={copy.displayName}
      name="displayName"
      autoComplete="name"
      required
      minLength={DISPLAY_NAME_MIN_LENGTH}
      maxLength={DISPLAY_NAME_MAX_LENGTH}
      value={value}
      helper={copy.displayNameHelper}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
}
