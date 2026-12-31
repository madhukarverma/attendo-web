'use client';
import {
  checkSlot,
  overlapping,
  SLOT_ROOM_MAX_LENGTH,
  type FieldError,
  type SlotDetails,
  type SlotInput,
  type SlotProblem,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SelectField } from '@attendo/ui/components/select-field';
import { TextField } from '@attendo/ui/components/text-field';
import { WarningIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';
import { fill } from '../../../lib/copy';
import { WEEKDAYS } from '../../../lib/dates';
import { FormButtons } from '../../../lib/form-sheet/form-buttons';
import { Form } from '../../../lib/forms/form';
import { useCheckedForm } from '../../../lib/forms/use-checked-form';
import type { Timetable, TimetableClass } from '../timetable';
import { lastEnd, timeText } from '../week';
import type { TimetableCopy } from './copy';

// A class of the week (TT-F-001), new or to change. The checks are core's checkSlot; one that
// overlaps another says so as it is typed, and can still be saved (5.4).

export interface ClassFormProps {
  copy: TimetableCopy;
  timetable: Timetable;
  /** The class to change; null for a new one. */
  opened: TimetableClass | null;
  /** The day that a new one starts with: a week is typed in one go, class after class. */
  weekday: number;
  pending: boolean;
  /** Why the last save saved nothing, above the buttons. */
  problem: ReactNode;
  /** `name` is the subject's, as the week shows it. */
  onSave: (details: SlotDetails, name: string) => void;
  onDelete: (opened: TimetableClass) => void;
  onCancel: () => void;
}

function startOf({ opened, weekday, timetable }: ClassFormProps): SlotInput {
  if (opened !== null) return { ...opened, room: opened.room ?? '' };
  const startsAt = lastEnd(timetable.classes, weekday);
  return { subjectId: '', weekday, startsAt, endsAt: '', room: '' };
}

export function ClassForm(props: ClassFormProps) {
  const { copy, timetable, opened, pending, problem, onSave, onDelete, onCancel } = props;
  const { subjects, classes } = timetable;
  const words = copy.form;
  const subjectOf = (id: string) => subjects.find((subject) => subject.id === id);
  const { draft, change, field, onSubmit, alert } = useCheckedForm<
    SlotInput,
    SlotDetails,
    FieldError<SlotDetails, SlotProblem>
  >({
    start: () => startOf(props),
    // One that another device has archived meanwhile can't be chosen any more.
    check: (entry) =>
      checkSlot({ ...entry, subjectId: subjectOf(entry.subjectId) ? entry.subjectId : '' }),
    say({ path, problem: wrong }) {
      if (wrong === 'TT-401') return words.problems[wrong];
      return path === 'weekday' ? '' : words.problems[path];
    },
    onSave(details) {
      onSave(details, subjectOf(details.subjectId)?.shortName ?? '');
    },
  });
  const overlaps = overlapping(draft, classes, opened?.id ?? null);

  return (
    <Form noValidate onSubmit={onSubmit} className="@container flex flex-col gap-4">
      <SelectField {...field('subjectId')} label={words.subject}>
        <option value="">{words.chooseSubject}</option>
        {subjects.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </SelectField>
      <SelectField
        label={words.weekday}
        value={draft.weekday}
        onChange={(event) => {
          change({ weekday: Number(event.currentTarget.value) });
        }}
      >
        {WEEKDAYS.map(({ name }, index) => (
          <option key={name} value={index + 1}>
            {name}
          </option>
        ))}
      </SelectField>
      <div>
        <div className="grid items-start gap-4 @min-[19rem]:grid-cols-2">
          <TextField
            {...field('startsAt')}
            type="time"
            label={words.starts}
            onChange={(event) => {
              // The end is right or wrong by the start (TT-401), so it isn't called wrong any more.
              change({ startsAt: event.currentTarget.value, endsAt: draft.endsAt });
            }}
          />
          <TextField {...field('endsAt')} type="time" label={words.ends} />
        </div>
        {/* There before its words, so that a screen reader hears them come. */}
        <div role="status">
          {overlaps.length > 0 && (
            <div className="mt-3 flex gap-2 rounded-16 bg-warn/12 p-3 text-small">
              <WarningIcon size={20} weight="fill" className="shrink-0 text-warn" aria-hidden />
              <div>
                {overlaps.map((other) => (
                  <p key={other.id}>
                    {fill(words.overlaps, {
                      name: other.subject.shortName,
                      time: timeText(other, copy.timeRange),
                    })}
                  </p>
                ))}
                <p className="text-ink-2">{words.overlapsNote}</p>
              </div>
            </div>
          )}
        </div>
      </div>
      <TextField
        {...field('room')}
        label={words.room}
        maxLength={SLOT_ROOM_MAX_LENGTH}
        autoComplete="off"
      />
      {alert}
      {problem}
      <FormButtons copy={copy} pending={pending} onCancel={onCancel}>
        {opened !== null && (
          <Button
            variant="danger"
            disabled={pending}
            onClick={() => {
              onDelete(opened);
            }}
          >
            {words.delete}
          </Button>
        )}
      </FormButtons>
    </Form>
  );
}
