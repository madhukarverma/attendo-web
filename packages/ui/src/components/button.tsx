import type { ButtonHTMLAttributes, MouseEvent, ReactNode, Ref } from 'react';
import { cx } from './helpers';

// Button and IconButton (spec 9.6, 9.5). Primary and secondary sit on a solid shadow and press
// down 3 px (MOT-U-005); the press runs on the snappy spring from the motion registry
// (components.css). Loading swaps the icon for a spinner without changing the width.

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** The button element, for moving focus to it (React 19 passes refs as props). */
  ref?: Ref<HTMLButtonElement>;
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  /** A Phosphor icon at 20 px, before the label. */
  icon?: ReactNode;
  /**
   * Shows the spinner and blocks presses (and form submits); the label stays for screen readers.
   * The button stays focusable (aria-disabled, not disabled), so focus isn't lost mid-submit.
   */
  loading?: boolean;
}

function Spinner() {
  return <span className="ui-spinner" aria-hidden="true" />;
}

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled,
  type = 'button',
  className,
  children,
  onClick,
  ...rest
}: ButtonProps) {
  const block = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
  };
  return (
    <button
      {...rest}
      type={type}
      disabled={disabled}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      onClick={loading ? block : onClick}
      className={cx(
        'ui-button',
        `ui-button--${variant}`,
        size === 'sm' && 'ui-button--sm',
        loading && !icon && 'ui-button--busy',
        className,
      )}
    >
      {icon !== undefined && (
        <span className="ui-button__icon">{loading ? <Spinner /> : icon}</span>
      )}
      <span className="ui-button__label">{children}</span>
      {loading && icon === undefined && (
        <span className="ui-button__overlay">
          <Spinner />
        </span>
      )}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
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
