'use client';
import { passwordStrength, type PasswordStrength } from '@attendo/core';
import { TextField } from '@attendo/ui/components/text-field';
import type { FieldsCopy } from './copy';

// AUTH-F-001: the new-password field on sign-up and reset, with the strength meter. The meter is
// advisory (D7): only the length rules block, and the server checks them again with the breach
// check (D1). Four bars fill with the score; the line under them names it in words, so colour
// is never the only signal (A11Y-N-001).

const BAR_COLOUR: Record<PasswordStrength, string> = {
  0: 'bg-bad',
  1: 'bg-bad',
  2: 'bg-warn',
  3: 'bg-ok',
  4: 'bg-ok',
};

export function PasswordMeter({ password, copy }: { password: string; copy: FieldsCopy }) {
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
      <p className="text-caption text-ink-2">{copy.strength[score]}</p>
    </div>
  );
}

export interface PasswordFieldProps {
  copy: FieldsCopy;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** The server answered AUTH-104: the rules, or a password found in a breach. */
  problem: 'rules' | 'breached' | null;
}

export function PasswordField({ copy, label, value, onChange, problem }: PasswordFieldProps) {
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
      />
      {value !== '' && <PasswordMeter password={value} copy={copy} />}
    </div>
  );
}
