import { useId, type InputHTMLAttributes, type Ref } from 'react';
import { cx, messageWithCode } from './helpers';
import { WarningCircleIcon } from './icons';

// TextField (spec 9.6): 48 px high, radius 10, label above, helper or error below. The error ends
// with its code, if it has one, and is tied to the input with aria-describedby and aria-invalid.
// A caller's own aria-describedby (a line it shows under the field, such as a strength meter) is
// kept after it.

export interface FieldError {
  message: string;
  /** From spec 17. A form's own check, such as a missing name, has none. */
  code?: string;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  helper?: string;
  error?: FieldError | null;
  id?: string;
  /** The input itself, to focus it or set its validity (React 19 passes ref as a prop). */
  ref?: Ref<HTMLInputElement>;
}

export function TextField({
  label,
  helper,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  ...rest
}: TextFieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const noteId = `${inputId}-note`;
  const note = error ? messageWithCode(error.message, error.code) : helper;
  const described = [note ? noteId : null, describedBy].filter(Boolean).join(' ');
  return (
    <div className={cx('ui-field', className)}>
      <label className="ui-field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        {...rest}
        id={inputId}
        className="ui-field__input"
        aria-invalid={error ? true : undefined}
        aria-describedby={described === '' ? undefined : described}
      />
      {note && (
        <p id={noteId} className={cx('ui-field__note', error && 'ui-field__note--error')}>
          {error && <WarningCircleIcon className="ui-field__icon" size={20} aria-hidden />}
          {note}
        </p>
      )}
    </div>
  );
}
