'use client';
import { useId, type CSSProperties } from 'react';
import { cx } from './helpers';

// SegmentedControl (spec 9.6): a radio group drawn as a 44 px track with equal segments. The
// selected one sits on an --ink pill that slides on the snappy spring (MOT-U-009: a new choice
// mid-slide continues from where the pill is). Native radios give arrow keys and form values.

export interface Segment<T extends string> {
  value: T;
  label: string;
  /** In a choice of days: this one is today. A ring shows it and screen readers say it. */
  today?: boolean;
}

export interface SegmentedControlProps<T extends string> {
  /** Names the group for screen readers. */
  label: string;
  /** The id of text that explains the choice, read after the name. */
  describedBy?: string;
  segments: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  name?: string;
  className?: string;
}

export function SegmentedControl<T extends string>({
  label,
  describedBy,
  segments,
  value,
  onChange,
  name,
  className,
}: SegmentedControlProps<T>) {
  const generated = useId();
  const groupName = name ?? generated;
  const index = Math.max(
    segments.findIndex((segment) => segment.value === value),
    0,
  );
  const style = {
    '--ui-segments': String(segments.length),
    '--ui-segment-index': String(index),
  } as CSSProperties;
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-describedby={describedBy}
      className={cx('ui-segmented', className)}
      style={style}
    >
      <span className="ui-segmented__pill" aria-hidden="true" />
      {segments.map((segment) => (
        <label
          key={segment.value}
          className={cx(
            'ui-segmented__segment',
            segment.value === value && 'ui-segmented__segment--on',
            segment.today && 'ui-segmented__segment--today',
          )}
        >
          <input
            type="radio"
            className="ui-visually-hidden"
            name={groupName}
            value={segment.value}
            checked={segment.value === value}
            aria-current={segment.today ? 'date' : undefined}
            onChange={() => {
              onChange(segment.value);
            }}
          />
          {segment.label}
        </label>
      ))}
    </div>
  );
}
