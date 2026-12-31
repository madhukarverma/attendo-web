import { useId, type ReactNode } from 'react';
import { cx, messageWithCode } from './helpers';
import { WarningCircleIcon } from './icons';

// What every field of a form has around its control (spec 9.6): the label above, and the helper or
// error below. The error ends with its code, if it has one, and is tied to the control with
// aria-describedby and aria-invalid. A caller's own aria-describedby (a line it shows under the
// field, such as a strength meter) is kept after it.

export interface FieldError {
  message: string;
  /** From spec 17. A form's own check, such as a missing name, has none. */
  code?: string;
}

export interface FieldProps {
  label: string;
  helper?: string;
  error?: FieldError | null;
  id?: string;
  className?: string;
  'aria-describedby'?: string;
}

/** What ties a control to its field, and gives it the 9.6 look. */
interface FieldControl {
  id: string;
  className: string;
  'aria-invalid': true | undefined;
  'aria-describedby': string | undefined;
}

/** Everything but a field's own props is the control's, which `render` draws. */
export function Field<Control extends object>({
  label,
  helper,
  error,
  id,
  className,
  'aria-describedby': describedBy,
  render,
  ...rest
}: FieldProps & Control & { render: (control: Control & FieldControl) => ReactNode }) {
  const generated = useId();
  const controlId = id ?? generated;
  const noteId = `${controlId}-note`;
  const note = error ? messageWithCode(error.message, error.code) : helper;
  const described = [note ? noteId : null, describedBy].filter(Boolean).join(' ');
  return (
    <div className={cx('ui-field', className)}>
      <label className="ui-field__label" htmlFor={controlId}>
        {label}
      </label>
      {render({
        // What is left of the props is Control, which TypeScript can't work out for a generic.
        ...(rest as unknown as Control),
        id: controlId,
        className: 'ui-field__input',
        'aria-invalid': error ? true : undefined,
        'aria-describedby': described === '' ? undefined : described,
      })}
      {note && (
        <p id={noteId} className={cx('ui-field__note', error && 'ui-field__note--error')}>
          {error && <WarningCircleIcon className="ui-field__icon" size={20} aria-hidden />}
          {note}
        </p>
      )}
    </div>
  );
}
