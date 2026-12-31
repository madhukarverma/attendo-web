'use client';
import { dayBlock } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import Link from 'next/link';
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { withDay } from '../../../lib/day-address';
import { DeviceError } from '../../../lib/device-error';
import { SheetNotes } from '../../../lib/form-sheet/sheet-notes';
import { useFormSheet } from '../../../lib/form-sheet/use-form-sheet';
import { LinkLabel } from '../../../lib/link-status';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useStudent } from '../../academics';
import type { StudentEvent } from '../college-events';
import { detailsOf } from '../event-details';
import { useChosenDay } from '../hooks/use-chosen-day';
import { useEventChanges } from '../hooks/use-event-changes';
import type { StudentCalendar } from '../hooks/use-student-days';
import { Agenda } from './agenda';
import type { CalendarCopy } from './copy';
import { Legend } from './legend';
import { Month } from './month';

const loadSheet = () => import('./event-sheet');

export interface CalendarDaysProps {
  copy: CalendarCopy;
  calendar: StudentCalendar;
}

/**
 * The month and the chosen day's agenda (CAL-F-001), and the sheet in which the student adds and
 * changes events of their own (CAL-F-002).
 */
export function CalendarDays({ copy, calendar }: CalendarDaysProps) {
  const { today, days } = calendar;
  const { userId } = useDeviceSync();
  const academic = useStudent();
  const term = academic.state === 'ready' ? academic.value.student.term : null;
  const chosen = useChosenDay(today);
  const { date } = chosen;
  const changes = useEventChanges(userId, copy.events, ({ startsOn, endsOn }) => {
    chosen.choose(startsOn <= date && date <= endsOn ? date : startsOn);
  });
  const sheet = useFormSheet(loadSheet, changes);
  /** The event of the form, as it was when that opened; null for a new one. */
  const [edited, setEdited] = useState<StudentEvent | null>(null);
  const opening = sheet.open && sheet.part.state === 'loading';

  const root = useRef<HTMLDivElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  /** Where the focus goes from the sheet: the event may have gone meanwhile, or be another day's. */
  const opener = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const editButton =
      edited && root.current?.querySelector<HTMLElement>(`[data-event="${edited.id}"]`);
    opener.current = editButton ?? addButton.current;
  });

  function openForm(event: StudentEvent | null) {
    setEdited(event);
    sheet.show();
  }

  const gone =
    sheet.open &&
    !changes.pending &&
    edited !== null &&
    !days.events.some(({ id }) => id === edited.id);
  const closeGone = useEffectEvent(() => {
    sheet.close();
    if (edited !== null) changes.deletedElsewhere(edited);
  });
  useEffect(() => {
    if (gone) closeGone();
  }, [gone]);

  return (
    <div
      ref={root}
      className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:grid-rows-[auto_1fr]"
    >
      <Month copy={copy} today={today} days={days} chosen={chosen} />
      <Agenda
        copy={copy}
        calendar={calendar}
        date={date}
        opening={opening ? (edited?.id ?? null) : null}
        onEdit={openForm}
        className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
      >
        <div className="flex flex-wrap gap-2">
          <Button
            ref={addButton}
            loading={opening && edited === null}
            onClick={() => {
              openForm(null);
            }}
          >
            {copy.events.add}
          </Button>
          {dayBlock({ date, today, termStartsOn: term?.startsOn ?? null }) === null && (
            // Not fetched ahead: every day has an address of its own (OPS-N-006).
            <Link
              href={withDay('/app/classes', date === today ? null : date)}
              prefetch={false}
              className="ui-button ui-button--secondary"
            >
              <LinkLabel>{copy.agenda.mark}</LinkLabel>
            </Link>
          )}
        </div>
        <SheetNotes
          copy={copy}
          changes={changes}
          sheet={sheet}
          onRetry={() => {
            opener.current?.focus();
            sheet.show();
          }}
        />
      </Agenda>
      <Legend copy={copy} />
      {sheet.part.state === 'ready' && (
        <sheet.part.value.FormSheet
          copy={copy}
          title={edited === null ? copy.events.addTitle : copy.events.editTitle}
          sheet={sheet}
          opener={opener}
        >
          <sheet.part.value.EventForm
            copy={copy}
            start={
              edited === null
                ? { title: '', kind: 'exam', startsOn: date, endsOn: date, note: '' }
                : { ...detailsOf(edited), note: edited.note ?? '' }
            }
            pending={changes.pending}
            problem={sheet.failed && <DeviceError copy={copy} />}
            onSave={(details) => {
              if (edited === null) changes.add(details, sheet.closeSaved);
              else changes.edit(edited, details, sheet.closeSaved);
            }}
            onCancel={sheet.close}
            onDelete={
              edited === null
                ? undefined
                : () => {
                    changes.remove(edited, sheet.closeSaved);
                  }
            }
          />
        </sheet.part.value.FormSheet>
      )}
    </div>
  );
}
