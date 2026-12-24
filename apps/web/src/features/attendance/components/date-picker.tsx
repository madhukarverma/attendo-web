'use client';
import type { IsoDate } from '@attendo/core';
import { IconButton } from '@attendo/ui/components/icon-button';
import { CalendarBlankIcon } from '@phosphor-icons/react/ssr';
import { useRef } from 'react';

// The browser's own date picker behind a calendar button (spec 8.4, Stage 2 clarification g). The
// date field lies over the button, see-through, and takes the taps: that opens the picker on
// iPhones too, where a script can't (showPicker for dates: caniuse, 24 Dec 2026). The keyboard has
// the button alone, since the field would be three stops, for a day, a month and a year unseen.

export interface DatePickerProps {
  label: string;
  /** The first and the last day that can be chosen. */
  first: IsoDate | undefined;
  last: IsoDate | undefined;
  chosen: IsoDate;
  /** Null when the student cleared the field. */
  onChoose: (day: IsoDate | null) => void;
}

export function DatePicker({ label, first, last, chosen, onChoose }: DatePickerProps) {
  const field = useRef<HTMLInputElement>(null);
  function open() {
    try {
      field.current?.showPicker();
    } catch {
      // An older browser, whose field opens the picker by itself; and the strip has every day too.
      field.current?.focus();
    }
  }
  return (
    <div className="focus-around relative rounded-full">
      <IconButton
        label={label}
        icon={<CalendarBlankIcon size={24} weight="bold" />}
        onClick={open}
      />
      <input
        ref={field}
        type="date"
        tabIndex={-1}
        aria-label={label}
        min={first}
        max={last}
        value={chosen}
        onClick={open}
        onChange={({ target }) => {
          // Not every browser's picker keeps to the limits.
          if (target.validity.valid) onChoose(target.value === '' ? null : target.value);
        }}
        className="absolute inset-0 size-full cursor-pointer text-body opacity-0"
      />
    </div>
  );
}
