import { useId, type InputHTMLAttributes } from 'react';
import { WarningCircleIcon } from '@phosphor-icons/react/ssr';
import { cx, messageWithCode } from './helpers';

// TextField (spec 9.6): 48 px high, radius 10, label above, helper or error below. The error ends
// with its code and is tied to the input with aria-describedby and aria-invalid.

export interface FieldError {
  message: string;
  code: string;
}

export interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  helper?: string;
  error?: FieldError | null;
  id?: string;
}

export function TextField({ label, helper, error, id, className, ...rest }: TextFieldProps) {
  const generated = useId();
  const inputId = id ?? generated;
  const noteId = `${inputId}-note`;
  const note = error ? messageWithCode(error.message, error.code) : helper;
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
        aria-describedby={note ? noteId : undefined}
      />
      {note && (
        <p id={noteId} className={cx('ui-field__note', error && 'ui-field__note--error')}>
          {error && (
            <WarningCircleIcon className="ui-field__icon" size={20} weight="bold" aria-hidden />
          )}
          {note}
        </p>
      )}
    </div>
  );
}
