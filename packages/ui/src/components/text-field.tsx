import type { InputHTMLAttributes, Ref } from 'react';
import { Field, type FieldProps } from './field';

// TextField (spec 9.6): 48 px high, radius 10. With `type="time"` or `type="date"` it is the
// browser's own control, picker included, in the same look: its value is "14:05" or "2026-08-05"
// whatever the device shows, and '' until it is whole.

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, keyof FieldProps> & {
  /** The input itself, to focus it or set its validity (React 19 passes ref as a prop). */
  ref?: Ref<HTMLInputElement>;
};

export type TextFieldProps = FieldProps & InputProps;

export function TextField(props: TextFieldProps) {
  return <Field<InputProps> {...props} render={(control) => <input {...control} />} />;
}
