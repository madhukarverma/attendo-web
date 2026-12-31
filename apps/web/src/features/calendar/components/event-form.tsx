'use client';
import {
  checkEvent,
  EVENT_TITLE_MAX_LENGTH,
  FIRST_DATE,
  LAST_DATE,
  PERSONAL_EVENT_KINDS,
  type EventDetails,
  type EventInput,
  type EventProblem,
  type FieldError,
  type IsoDate,
  type PersonalEventKind,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SelectField } from '@attendo/ui/components/select-field';
import { TextAreaField } from '@attendo/ui/components/text-area-field';
import { TextField } from '@attendo/ui/components/text-field';
import type { ReactNode } from 'react';
import { FormButtons } from '../../../lib/form-sheet/form-buttons';
import { Form } from '../../../lib/forms/form';
import { useCheckedForm } from '../../../lib/forms/use-checked-form';
import type { StudentEvent } from '../college-events';
import type { CalendarCopy, EventFormCopy } from './copy';

// The form of a student's own event (CAL-F-002), for a new one and for one they change. The checks
// are core's checkEvent; its dates are the browser's own date fields, so a phone shows its calendar.

export interface EventFormProps {
  copy: Pick<CalendarCopy, 'form' | 'kinds' | 'save' | 'cancel'>;
  /** The event to change; null for a new one. */
  event: StudentEvent | null;
  /** The day of a new one, until the student chooses another. */
  date: IsoDate;
  pending: boolean;
  /** Why the last save saved nothing, above the buttons. */
  problem?: ReactNode;
  onSave: (details: EventDetails) => void;
  onCancel: () => void;
  /** For an event that is there. */
  onDelete?: (() => void) | undefined;
}

function problemText(
  { path, problem }: FieldError<EventDetails, EventProblem>,
  copy: EventFormCopy['problems'],
): string {
  switch (problem) {
    case 'required':
      return path === 'title' ? copy.noTitle : copy.noDate;
    case 'too_long':
      return path === 'title' ? copy.longTitle : copy.longNote;
    case 'out_of_range':
      return copy.dateRange;
    case 'CAL-411':
      return copy['CAL-411'];
  }
}

/** What the fields start with. */
function startOf({ event, date }: Pick<EventFormProps, 'event' | 'date'>): EventInput {
  if (event === null) return { title: '', kind: 'exam', startsOn: date, endsOn: date, note: '' };
  const { title, kind, startsOn, endsOn, note } = event;
  // The database takes no other kind from a student.
  return { title, kind: kind as PersonalEventKind, startsOn, endsOn, note: note ?? '' };
}

export function EventForm({
  copy,
  event,
  date,
  pending,
  problem,
  onSave,
  onCancel,
  onDelete,
}: EventFormProps) {
  const words = copy.form;
  const { draft, change, field, onSubmit, alert } = useCheckedForm({
    start: () => startOf({ event, date }),
    check: checkEvent,
    say: (wrong) => problemText(wrong, words.problems),
    onSave,
  });
  const dates = { type: 'date', min: FIRST_DATE, max: LAST_DATE } as const;

  return (
    <Form noValidate onSubmit={onSubmit} className="@container flex flex-col gap-4">
      <TextField
        {...field('title')}
        label={words.title}
        maxLength={EVENT_TITLE_MAX_LENGTH}
        autoComplete="off"
      />
      <SelectField
        label={words.kind}
        helper={draft.kind === 'holiday' ? words.holidayNote : undefined}
        value={draft.kind}
        onChange={(event) => {
          change({ kind: event.currentTarget.value as PersonalEventKind });
        }}
      >
        {PERSONAL_EVENT_KINDS.map((kind) => (
          <option key={kind} value={kind}>
            {copy.kinds[kind]}
          </option>
        ))}
      </SelectField>
      <div className="grid items-start gap-4 @sm:grid-cols-2">
        <TextField
          {...field('startsOn')}
          {...dates}
          label={words.startsOn}
          onChange={(event) => {
            const startsOn = event.currentTarget.value;
            // Moved past the end, it takes that along: most events have one day.
            change(startsOn > draft.endsOn ? { startsOn, endsOn: startsOn } : { startsOn });
          }}
        />
        <TextField {...field('endsOn')} {...dates} label={words.endsOn} />
      </div>
      {/* Its check says when it is too long: a limit here would cut a pasted one without a word. */}
      <TextAreaField {...field('note')} label={words.note} />
      {alert}
      {problem}
      <FormButtons copy={copy} pending={pending} onCancel={onCancel}>
        {onDelete !== undefined && (
          <Button type="button" variant="danger" onClick={onDelete} disabled={pending}>
            {words.delete}
          </Button>
        )}
      </FormButtons>
    </Form>
  );
}
