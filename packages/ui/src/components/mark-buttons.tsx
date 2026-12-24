'use client';
import { CheckIcon } from '@phosphor-icons/react/ssr';
import { useState, type CSSProperties } from 'react';
import { cx } from './helpers';
import type { Segment } from './segmented-control';

// The buttons that mark attendance (spec 8.4). They look like the segmented control, but a radio
// group can't be cleared by pressing its choice again (ATT-F-010), so these are buttons that are
// pressed or not. Marking happens many times a day, so only two things move (MOT-U-002): the
// colour, in 100 ms, and the check icon, which pops once. And they move only after a press:
// another day's marks, under another label, show at once, instead of every row moving.

export interface MarkButtonsProps<T extends string> {
  /** Names the group for screen readers: what is marked, and for which day. */
  label: string;
  options: readonly Segment<T>[];
  /** The pressed one, or null while nothing is marked. */
  value: T | null;
  /** Every press, the pressed button's own too: the caller's rule says what it means. */
  onPress: (value: T) => void;
  /** For days that can't be marked (ATT-F-012); the text that says why stands beside them. */
  disabled?: boolean;
  className?: string;
}

export function MarkButtons<T extends string>({
  label,
  options,
  value,
  onPress,
  disabled = false,
  className,
}: MarkButtonsProps<T>) {
  const [pressedFor, setPressedFor] = useState<string | null>(null);
  if (pressedFor !== null && pressedFor !== label) setPressedFor(null);
  return (
    <div
      role="group"
      aria-label={label}
      className={cx('ui-segmented', pressedFor !== null && 'ui-segmented--moves', className)}
      style={{ '--ui-segments': String(options.length) } as CSSProperties}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="ui-segmented__segment ui-mark"
          aria-pressed={option.value === value}
          disabled={disabled}
          onClick={() => {
            setPressedFor(label);
            onPress(option.value);
          }}
        >
          <CheckIcon size={20} weight="bold" className="ui-mark__check" aria-hidden />
          {option.label}
        </button>
      ))}
    </div>
  );
}
