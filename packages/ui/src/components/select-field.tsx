import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import type { Ref, SelectHTMLAttributes } from 'react';
import { Field, type FieldProps } from './field';

// SelectField: one choice from a list, such as a class's subject (8.5), in TextField's look (9.6).
// It is the browser's own <select>, so a phone shows its own picker and the keyboard works as
// everywhere. The caller gives the <option>s; a first one with an empty value asks for a choice.

type SelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  keyof FieldProps | 'multiple' | 'size'
> & {
  /** The select itself, to focus it or set its validity. */
  ref?: Ref<HTMLSelectElement>;
};

export type SelectFieldProps = FieldProps & SelectProps;

export function SelectField(props: SelectFieldProps) {
  return (
    <Field<SelectProps>
      {...props}
      render={(control) => (
        <span className="ui-field__select">
          <select {...control} />
          <CaretDownIcon className="ui-field__caret" size={20} weight="bold" aria-hidden />
        </span>
      )}
    />
  );
}
