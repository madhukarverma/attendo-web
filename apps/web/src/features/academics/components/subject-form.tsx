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
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { TextField } from '@attendo/ui/components/text-field';
import type { ReactNode } from 'react';
import { fill } from '../../../lib/copy';
import { FormButtons } from '../../../lib/form-sheet/form-buttons';
import { Form } from '../../../lib/forms/form';
import { useCheckedForm } from '../../../lib/forms/use-checked-form';
import { formatPercent } from '../../../lib/numbers';
import type { SubjectRow } from '../subject-store';
import { usedColors } from '../used-colors';
import { ColourField } from './colour-field';
import type { SubjectFormCopy } from './copy';

// The one subject form (8.4, ONB-F-006), for a new subject and for one the student edits. The
// checks are core's checkSubject. Who shows the form gives it its frame and its title, and says
// which field starts with the focus (`data-focus`).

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
  const { draft, change, field, onSubmit, alert } = useCheckedForm<
    SubjectInput,
    SubjectDetails,
    SubjectError
  >({
    start: () => startOf(props),
    check: (entry) =>
      checkSubject(
        // A new subject gets the colour its term uses least.
        subject === null ? { ...entry, colorIndex: nextColorIndex(usedColors(rows)) } : entry,
        rows.filter((row) => row.id !== subject?.id).map((row) => row.code),
      ),
    say: ({ problem }) => copy.problems[problem],
    onSave,
  });

  return (
    <Form
      aria-labelledby={labelledBy}
      noValidate
      onSubmit={onSubmit}
      className="@container flex flex-col gap-4"
    >
      <TextField
        {...field('name')}
        label={copy.name}
        maxLength={SUBJECT_NAME_MAX_LENGTH}
        autoComplete="off"
      />
      <TextField
        {...field('code')}
        label={copy.code}
        maxLength={SUBJECT_CODE_MAX_LENGTH}
        autoComplete="off"
      />
      <SegmentedControl
        label={copy.type}
        segments={[
          { value: 'theory', label: copy.types.theory },
          { value: 'lab', label: copy.types.lab },
          { value: 'other', label: copy.types.other },
        ]}
        value={draft.type}
        onChange={(type) => {
          change({ type });
        }}
      />
      <div className="grid items-start gap-4 @xl:grid-cols-3">
        <TextField
          {...field('target')}
          label={copy.target}
          helper={fill(copy.targetNote, { percent: formatPercent(minAttendancePercent) })}
          inputMode="numeric"
          maxLength={3}
          autoComplete="off"
        />
        <TextField
          {...field('lectureHours')}
          label={copy.lectureHours}
          helper={copy.lectureHoursNote}
          inputMode="numeric"
          maxLength={3}
          autoComplete="off"
        />
        <TextField
          {...field('credits')}
          label={copy.credits}
          inputMode="decimal"
          maxLength={4}
          autoComplete="off"
        />
      </div>
      {subject !== null && (
        <ColourField
          legend={copy.colour}
          names={copy.colours}
          value={draft.colorIndex}
          onChange={(colorIndex) => {
            change({ colorIndex });
          }}
        />
      )}
      {alert}
      {problem}
      <FormButtons copy={copy} pending={pending} onCancel={onCancel} />
    </Form>
  );
}
