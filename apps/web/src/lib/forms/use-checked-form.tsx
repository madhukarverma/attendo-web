'use client';
import { useState, type ChangeEvent, type ReactNode, type SubmitEvent } from 'react';

// A form whose fields one of core's checks looks at when it is sent (8.4, 8.5): each wrong field
// says what's wrong, the first one takes the focus, and a screen reader hears them all.

/** What a check finds wrong with a field: an error code (spec 17), or a word of its own. */
interface WrongField {
  path: string;
  problem: string;
}

/** The fields that take any text: a choice from a few takes `change`. */
type TextField<Input> = {
  [Field in keyof Input]-?: string extends Input[Field] ? Field : never;
}[keyof Input] &
  string;

export interface CheckedFormOptions<Input, Fields, Wrong extends WrongField> {
  /** What the fields start with. */
  start: () => Input;
  check: (draft: Input) => { ok: true; fields: Fields } | { ok: false; errors: readonly Wrong[] };
  /** What's wrong, in words, without the code. */
  say: (wrong: Wrong) => string;
  onSave: (fields: Fields) => void;
}

export interface CheckedForm<Input> {
  draft: Input;
  /** Those fields are no longer called wrong; the next save checks them again. */
  change: (fields: Partial<Input>) => void;
  /** For a text or a select field: what ties it to the draft, and what's wrong with it. */
  field: (path: TextField<Input>) => {
    'data-focus': string;
    error: { message: string; code?: string } | null;
    value: string;
    onChange: (
      event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
    ) => void;
  };
  onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  /** Goes above the form's buttons. */
  alert: ReactNode;
}

const ERROR_CODE = /^[A-Z]+-\d{3}$/u;

export function useCheckedForm<Input extends object, Fields, Wrong extends WrongField>({
  start,
  check,
  say,
  onSave,
}: CheckedFormOptions<Input, Fields, Wrong>): CheckedForm<Input> {
  const [draft, setDraft] = useState(start);
  const [errors, setErrors] = useState<readonly Wrong[]>([]);
  // All of them for a screen reader, after each save that found some and until the next change:
  // it reads an alert again whenever its words change.
  const [alert, setAlert] = useState({ save: 0, text: '' });

  function change(fields: Partial<Input>) {
    setDraft({ ...draft, ...fields });
    setErrors(errors.filter(({ path }) => !(path in fields)));
    setAlert({ ...alert, text: '' });
  }

  return {
    draft,
    change,
    field(path) {
      const wrong = errors.find((error) => error.path === path);
      return {
        'data-focus': path,
        error: wrong
          ? {
              message: say(wrong),
              ...(ERROR_CODE.test(wrong.problem) && { code: wrong.problem }),
            }
          : null,
        // By TextField, it is a string.
        value: draft[path] as string,
        onChange(event) {
          change({ [path]: event.currentTarget.value } as Partial<Input>);
        },
      };
    },
    onSubmit(event) {
      event.preventDefault();
      const checked = check(draft);
      if (checked.ok) {
        onSave(checked.fields);
        return;
      }
      setErrors(checked.errors);
      setAlert({ save: alert.save + 1, text: checked.errors.map(say).join(' ') });
      const wrong = checked.errors.map(({ path }) => `[data-focus="${path}"]`);
      event.currentTarget.querySelector<HTMLElement>(wrong.join())?.focus();
    },
    alert: alert.text !== '' && (
      <p key={alert.save} role="alert" className="sr-only">
        {alert.text}
      </p>
    ),
  };
}
