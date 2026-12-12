'use client';
import { TextField } from '@attendo/ui/components/text-field';
import { EMAIL_PATTERN } from '../email-pattern';
import { useValidity, type CheckedFieldProps } from './field-validity';

// The email field of every auth form: an address the schema refuses, such as "name@gmail",
// stops in the browser with a hint (AUTH-F-002, AUTH-F-004).

function emailValid(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

export function EmailField({ copy, value, onChange }: CheckedFieldProps) {
  const ref = useValidity(value, emailValid, copy.emailInvalid);
  return (
    <TextField
      ref={ref}
      label={copy.email}
      name="email"
      type="email"
      autoComplete="email"
      required
      maxLength={254}
      value={value}
      onChange={(event) => {
        onChange(event.target.value);
      }}
    />
  );
}
