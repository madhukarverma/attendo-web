'use client';
import {
  checkSubject,
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_NAME_MAX_LENGTH,
  type SubjectError,
  type SubjectFields,
  type SubjectType,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { TextField } from '@attendo/ui/components/text-field';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import type { OnboardingCopy } from '../../onboarding';
import type { AcademicsCopy } from './copy';

// A subject's name, code and type (ONB-F-006), to add one or edit one: the checks of onboarding's
// "Add another subject" (core's checkSubject), and a code no other subject of the term has. The
// name field takes focus when the form opens; problems are listed under the fields and announced.

interface SubjectFormValues {
  name: string;
  code: string;
  type: SubjectType;
}

export interface SubjectFormProps {
  copy: AcademicsCopy;
  /** The onboarding step's words for the fields and their problems. */
  fields: OnboardingCopy['subjects'];
  title: string;
  initial: SubjectFormValues;
  /** The codes of the term's other subjects. */
  otherCodes: readonly (string | null)[];
  pending: boolean;
  onSave: (fields: SubjectFields) => void;
  onCancel: () => void;
}

export function SubjectForm({
  copy,
  fields,
  title,
  initial,
  otherCodes,
  pending,
  onSave,
  onCancel,
}: SubjectFormProps) {
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<SubjectError[]>([]);
  const titleId = useId();
  const problemsId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const codeInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameInput.current?.focus();
  }, []);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const checked = checkSubject(draft, otherCodes);
    if (!checked.ok) {
      setErrors(checked.errors);
      const first = checked.errors[0]?.path;
      (first === 'code' ? codeInput : nameInput).current?.focus();
      return;
    }
    setErrors([]);
    onSave(checked.fields);
  }

  const describedBy = (field: string) =>
    errors.some((error) => error.path === field) ? problemsId : undefined;
  const problems = [...new Set(errors.map((error) => fields.problems[error.problem]))];

  return (
    <Form
      aria-labelledby={titleId}
      noValidate
      onSubmit={onSubmit}
      className="flex flex-col gap-4 rounded-16 border border-line p-4"
    >
      <h3 id={titleId} className="text-small font-semibold">
        {title}
      </h3>
      <TextField
        ref={nameInput}
        label={fields.name}
        aria-describedby={describedBy('name')}
        value={draft.name}
        maxLength={SUBJECT_NAME_MAX_LENGTH}
        onChange={(event) => {
          setDraft({ ...draft, name: event.currentTarget.value });
        }}
      />
      <TextField
        ref={codeInput}
        label={fields.code}
        aria-describedby={describedBy('code')}
        value={draft.code}
        maxLength={SUBJECT_CODE_MAX_LENGTH}
        onChange={(event) => {
          setDraft({ ...draft, code: event.currentTarget.value });
        }}
      />
      <SegmentedControl
        label={fields.type}
        segments={[
          { value: 'theory', label: fields.types.theory },
          { value: 'lab', label: fields.types.lab },
          { value: 'other', label: fields.types.other },
        ]}
        value={draft.type}
        onChange={(type) => {
          setDraft({ ...draft, type });
        }}
      />
      {problems.length > 0 && (
        <ul id={problemsId} role="alert" className="flex flex-col gap-1 text-small text-bad">
          {problems.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          {copy.subjects.cancel}
        </Button>
        <Button type="submit" loading={pending}>
          {copy.subjects.save}
        </Button>
      </div>
    </Form>
  );
}
