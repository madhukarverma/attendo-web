import type { ReactNode } from 'react';
import type { ConsentCopy } from './copy';

// AUTH-F-002 and PRV-P-002: the 18+ confirmation and the terms, both required, under the short
// notice of what Attendo keeps and why. Used by sign-up and /welcome. Each row is a 44 px target
// (9.9): the whole label toggles its box.

function Checkbox({
  name,
  checked,
  onChange,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  children: ReactNode;
}) {
  return (
    // min-h-[44px]: the 9.9 touch target, which has no spacing step of its own.
    <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-small">
      <input
        type="checkbox"
        name={name}
        required
        checked={checked}
        onChange={(event) => {
          onChange(event.target.checked);
        }}
        className="size-6 shrink-0 cursor-pointer accent-ink"
      />
      <span>{children}</span>
    </label>
  );
}

export interface ConsentFieldsProps {
  copy: ConsentCopy;
  ageConfirmed: boolean;
  termsAccepted: boolean;
  onAgeConfirmed: (checked: boolean) => void;
  onTermsAccepted: (checked: boolean) => void;
}

export function ConsentFields({
  copy,
  ageConfirmed,
  termsAccepted,
  onAgeConfirmed,
  onTermsAccepted,
}: ConsentFieldsProps) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-small text-ink-2">{copy.notice}</p>
      <Checkbox name="ageConfirmed" checked={ageConfirmed} onChange={onAgeConfirmed}>
        {copy.ageConfirmed}
      </Checkbox>
      <Checkbox name="termsAccepted" checked={termsAccepted} onChange={onTermsAccepted}>
        {copy.terms}
      </Checkbox>
    </div>
  );
}
