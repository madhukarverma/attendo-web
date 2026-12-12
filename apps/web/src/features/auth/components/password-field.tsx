'use client';
import { passwordStrength, type PasswordStrength } from '@attendo/core';
import { TextField } from '@attendo/ui/components/text-field';
import { useEffect, useId, useRef } from 'react';
import type { AuthFailure } from '../server/result';
import type { FieldsCopy } from './copy';

// AUTH-F-001: the new-password field on sign-up and reset, with the strength meter. The meter is
// advisory (D7): only the length rules block, and the server checks them again with the breach
// check (D1). Four bars fill with the score; the line under them names it in words, so colour
// is never the only signal (A11Y-N-001), and that line describes the input, so a screen reader
// reads the strength with the field.

const BAR_COLOUR: Record<PasswordStrength, string> = {
  0: 'bg-bad',
  1: 'bg-bad',
  2: 'bg-warn',
  3: 'bg-ok',
  4: 'bg-ok',
};

export interface PasswordMeterProps {
  password: string;
  copy: FieldsCopy;
  /** The strength line's id, for the input's aria-describedby. */
  id?: string;
}

export function PasswordMeter({ password, copy, id }: PasswordMeterProps) {
  const score = passwordStrength(password);
  return (
    <div className="flex flex-col gap-1" data-score={score}>
      <div className="flex gap-1" aria-hidden="true">
        {[1, 2, 3, 4].map((bar) => (
          <span
            key={bar}
            className={`h-1 flex-1 rounded-full ${score >= bar ? BAR_COLOUR[score] : 'bg-surface-2'}`}
          />
        ))}
      </div>
      <p id={id} className="text-caption text-ink-2">
        {copy.strength[score]}
      </p>
    </div>
  );
}

export interface PasswordFieldProps {
  copy: FieldsCopy;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The form's last failure: AUTH-104 marks this field (the rules, or a known breach). */
  failure: AuthFailure | null;
}

export type PasswordProblem = 'rules' | 'breached' | null;

/** What AUTH-104 says about the password; the form shows no ErrorNote of its own for it. */
export function passwordProblem(failure: AuthFailure | null): PasswordProblem {
  if (failure?.code !== 'AUTH-104') return null;
  return failure.breached ? 'breached' : 'rules';
}

export function PasswordField({ copy, label, value, onChange, failure }: PasswordFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  const meterId = useId();
  const problem = passwordProblem(failure);
  // AUTH-104 shows on the field instead of in an announced ErrorNote, so each such failure moves
  // focus to the field: a screen reader then reads its label and the error (A11Y-N-001).
  useEffect(() => {
    if (failure?.code === 'AUTH-104') input.current?.focus();
  }, [failure]);
  const error =
    problem === null
      ? null
      : {
          message: problem === 'breached' ? copy.passwordBreached : copy.errors['AUTH-104'],
          code: 'AUTH-104',
        };
  return (
    <div className="flex flex-col gap-2">
      <TextField
        ref={input}
        label={label}
        name="password"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={1_000}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        helper={copy.passwordHelper}
        error={error}
        aria-describedby={value === '' ? undefined : meterId}
      />
      {value !== '' && <PasswordMeter password={value} copy={copy} id={meterId} />}
    </div>
  );
}
