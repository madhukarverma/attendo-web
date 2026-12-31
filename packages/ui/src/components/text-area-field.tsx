import type { Ref, TextareaHTMLAttributes } from 'react';
import { Field, type FieldProps } from './field';

// TextAreaField: text of more than one line, such as an event's note (CAL-F-002), in TextField's
// look (9.6). It starts three lines high and grows with what is typed, or by its corner where the
// browser can't do that.

type TextAreaProps = Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, keyof FieldProps> & {
  /** The text area itself, to focus it or set its validity. */
  ref?: Ref<HTMLTextAreaElement>;
};

export type TextAreaFieldProps = FieldProps & TextAreaProps;

export function TextAreaField(props: TextAreaFieldProps) {
  return (
    <Field<TextAreaProps> {...props} render={(control) => <textarea rows={3} {...control} />} />
  );
}
