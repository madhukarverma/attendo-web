import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import type { ButtonVariant } from './button';
import { cx } from './helpers';

// IconButton (spec 9.6): a Button that is only an icon, with the same states. In a file of its own,
// because sign-up, which has Button and none of these, is at the limit of its size (PERF-N-003).

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  /** The button element, for moving focus to it. */
  ref?: Ref<HTMLButtonElement>;
  /** What the button does, read by screen readers (the icon has no text). */
  label: string;
  /** A Phosphor icon at 24 px. */
  icon: ReactNode;
  variant?: Exclude<ButtonVariant, 'danger'>;
}

export function IconButton({
  label,
  icon,
  variant = 'ghost',
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      aria-label={label}
      className={cx('ui-button', 'ui-icon-button', `ui-button--${variant}`, className)}
    >
      <span className="ui-button__icon" aria-hidden="true">
        {icon}
      </span>
    </button>
  );
}
