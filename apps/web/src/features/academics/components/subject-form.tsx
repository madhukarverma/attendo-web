'use client';
import {
  checkSubject,
  nextColorIndex,
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_NAME_MAX_LENGTH,
  type SubjectDetails,
  type SubjectError,
  type SubjectInput,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { TextField, type TextFieldProps } from '@attendo/ui/components/text-field';
import { useRef, useState, type ReactNode, type SubmitEvent } from 'react';
import { fill } from '../../../lib/copy';
import { Form } from '../../../lib/forms/form';
import { formatPercent } from '../../../lib/numbers';
import type { SubjectRow } from '../subject-store';
import { usedColors } from '../used-colors';
import { ColourField } from './colour-field';
import type { SubjectFormCopy } from './copy';

// The one subject form (8.4, ONB-F-006), for a new subject and for one the student edits. The
// checks are core's checkSubject: each wrong field says what's wrong, the first one takes the
// focus, and a screen reader hears them all. Who shows the form gives it its frame and its title,
// and says which field starts with the focus (`data-focus`).

export interface SubjectFormProps {
  copy: SubjectFormCopy;
  /** The id of the form's title, where nothing around the form has it. */
  labelledBy?: string;
  /** The subject to edit; null for a new one. */
  subject: SubjectRow | null;
  /** The term's subjects, archived ones too. */
  rows: readonly SubjectRow[];
  /** The college's minimum attendance, a new subject's target. */
  minAttendancePercent: number;
  pending: boolean;
  /** Why the last save saved nothing, above the buttons. */
  problem?: ReactNode;
  onSave: (details: SubjectDetails) => void;
  onCancel: () => void;
}

/** What the fields start with. */
function startOf({ subject, minAttendancePercent }: SubjectFormProps): SubjectInput {
  if (subject === null) {
    return {
      name: '',
      code: '',
      type: 'theory',
      target: String(minAttendancePercent),
      lectureHours: '',
      credits: '',
      // Chosen as it is saved.
      colorIndex: 0,
    };
  }
  return {
    name: subject.name,
    code: subject.code ?? '',
    type: subject.type,
    target: String(subject.target_percent),
    lectureHours: String(subject.lecture_hours ?? ''),
    credits: String(subject.credits ?? ''),
    colorIndex: subject.color_index,
  };
}

export function SubjectForm(props: SubjectFormProps) {
  const { copy, labelledBy, subject, rows, minAttendancePercent } = props;
  const { pending, problem, onSave, onCancel } = props;
  const [draft, setDraft] = useState(() => startOf(props));
  const [errors, setErrors] = useState<SubjectError[]>([]);
  // All of them for a screen reader, after each save that found some and until the next change:
  // it reads an alert again whenever its words change.
  const [alert, setAlert] = useState({ save: 0, text: '' });
  const form = useRef<HTMLFormElement>(null);

  function change<Field extends keyof SubjectInput>(field: Field, value: SubjectInput[Field]) {
    setDraft({ ...draft, [field]: value });
    setErrors(errors.filter((error) => error.path !== field));
    setAlert({ ...alert, text: '' });
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const others = rows.filter((row) => row.id !== subject?.id);
    const checked = checkSubject(
      // A new subject gets the colour its term uses least.
      subject === null ? { ...draft, colorIndex: nextColorIndex(usedColors(rows)) } : draft,
      others.map((row) => row.code),
    );
    if (checked.ok) {
      onSave(checked.fields);
      return;
    }
    setErrors(checked.errors);
    const problems = checked.errors.map((error) => copy.problems[error.problem]);
    setAlert({ save: alert.save + 1, text: problems.join(' ') });
    const wrong = checked.errors.map((error) => `[data-focus="${error.path}"]`);
    form.current?.querySelector<HTMLElement>(wrong.join())?.focus();
  }

  function field(
    path: 'name' | 'code' | 'target' | 'lectureHours' | 'credits',
    settings: Omit<TextFieldProps, 'error' | 'value' | 'onChange'>,
  ) {
    const wrong = errors.find((error) => error.path === path);
    return (
      <TextField
        {...settings}
        data-focus={path}
        autoComplete="off"
        error={wrong && { message: copy.problems[wrong.problem] }}
        value={draft[path]}
        onChange={(event) => {
          change(path, event.currentTarget.value);
        }}
      />
    );
  }

  return (
    <Form
      ref={form}
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={onSubmit}
      className="@container flex flex-col gap-4"
    >
      {field('name', { label: copy.name, maxLength: SUBJECT_NAME_MAX_LENGTH })}
      {field('code', { label: copy.code, maxLength: SUBJECT_CODE_MAX_LENGTH })}
      <SegmentedControl
        label={copy.type}
        segments={[
          { value: 'theory', label: copy.types.theory },
          { value: 'lab', label: copy.types.lab },
          { value: 'other', label: copy.types.other },
        ]}
        value={draft.type}
        onChange={(type) => {
          change('type', type);
        }}
      />
      <div className="grid items-start gap-4 @xl:grid-cols-3">
        {field('target', {
          label: copy.target,
          helper: fill(copy.targetNote, { percent: formatPercent(minAttendancePercent) }),
          inputMode: 'numeric',
          maxLength: 3,
        })}
        {field('lectureHours', {
          label: copy.lectureHours,
          helper: copy.lectureHoursNote,
          inputMode: 'numeric',
          maxLength: 3,
        })}
        {field('credits', { label: copy.credits, inputMode: 'decimal', maxLength: 4 })}
      </div>
      {subject !== null && (
        <ColourField
          legend={copy.colour}
          names={copy.colours}
          value={draft.colorIndex}
          onChange={(index) => {
            change('colorIndex', index);
          }}
        />
      )}
      {alert.text !== '' && (
        <p key={alert.save} role="alert" className="sr-only">
          {alert.text}
        </p>
      )}
      {problem}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {copy.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {copy.save}
        </Button>
      </div>
    </Form>
  );
}
