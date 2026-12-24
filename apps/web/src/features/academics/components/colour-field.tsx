'use client';
import { useId } from 'react';
import { subjectColor } from '../../../lib/subject-color';

// A subject's colour (8.4): one of the eight of 9.2, as 44 px radios. A ring marks the chosen
// one, and its name stands beside the legend, so the colour alone never says which it is.

export interface ColourFieldProps {
  legend: string;
  /** By colour index. */
  names: readonly string[];
  value: number;
  onChange: (index: number) => void;
}

export function ColourField({ legend, names, value, onChange }: ColourFieldProps) {
  const group = useId();
  return (
    <fieldset>
      <legend className="mb-1 text-small font-semibold">
        {legend}{' '}
        <span aria-hidden="true" className="font-normal text-ink-2">
          {names[value]}
        </span>
      </legend>
      <div className="grid w-fit grid-cols-4 gap-1 @md:grid-cols-8">
        {names.map((name, index) => (
          <label
            key={name}
            className={`focus-around relative flex size-[44px] items-center justify-center rounded-full border-2 ${index === value ? 'border-ink' : 'border-transparent'}`}
          >
            <input
              type="radio"
              className="absolute inset-0 size-full cursor-pointer opacity-0"
              name={group}
              aria-label={name}
              checked={index === value}
              onChange={() => {
                onChange(index);
              }}
            />
            <span
              aria-hidden="true"
              className="size-6 rounded-full border border-ink-3"
              style={{ background: subjectColor(index) }}
            />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
