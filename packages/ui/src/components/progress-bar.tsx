import type { CSSProperties } from 'react';
import { cx, drawingAria } from './helpers';

// ProgressBar (spec 9.6): 10 px high on a --surface-2 track, with an optional marker, a 2 px --ink
// line, where the target is. The fill moves by `transform: scaleX` on the settle spring (9.8, 13.4)
// and ends flat, so its end reads against the marker.

export interface ProgressBarProps {
  /** Percent, 0 to 100. */
  value: number;
  /** The fill's colour token, such as `var(--subject-2)` or `var(--ok)`. */
  color: string;
  /** Percent, 0 to 100. */
  target?: number;
  /** Says what the bar shows ("82%, target 75%"); leave out when the text beside it does. */
  label?: string;
  className?: string;
}

/** A percent as a share of the bar: past either end stays at that end. */
export function barShare(percent: number): number {
  return Math.min(Math.max(percent, 0), 100) / 100;
}

export function ProgressBar({ value, color, target, label, className }: ProgressBarProps) {
  const style = { '--ui-bar-color': color, '--ui-bar-share': String(barShare(value)) };
  return (
    <div className={cx('ui-bar', className)} style={style as CSSProperties} {...drawingAria(label)}>
      <span className="ui-bar__track">
        <span className="ui-bar__fill" />
      </span>
      {target !== undefined && (
        <span className="ui-bar__target" style={{ left: `${String(barShare(target) * 100)}%` }} />
      )}
    </div>
  );
}
