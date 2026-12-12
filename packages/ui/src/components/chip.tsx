import type { ButtonHTMLAttributes, HTMLAttributes } from 'react';
import { cx } from './helpers';

// Chip (spec 9.6): 32 px high, radius full, padding 0 12, caption weight 600. A chip with
// `onClick` is a toggle button (aria-pressed); without one it's a label. The hit area of a
// pressable chip reaches 44 px (9.9).

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
}

export function Chip({ selected = false, type = 'button', className, ...rest }: ChipProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-pressed={selected}
      className={cx('ui-chip', 'ui-chip--pressable', selected && 'ui-chip--selected', className)}
    />
  );
}

export function StaticChip({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...rest} className={cx('ui-chip', className)} />;
}
