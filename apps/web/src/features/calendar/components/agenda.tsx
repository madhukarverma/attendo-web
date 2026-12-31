'use client';
import { dayPlan, eventsOn, type DayPlan, type IsoDate } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import { DayChip } from '@attendo/ui/components/day-kind';
import type { Route } from 'next';
import Link from 'next/link';
import { useId, type ReactNode } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay, formatTime } from '../../../lib/dates';
import { LinkIcon } from '../../../lib/link-status';
import { subjectColor } from '../../../lib/subject-color';
import type { TimetableClass } from '../../timetable';
import type { StudentEvent } from '../college-events';
import type { StudentCalendar } from '../hooks/use-student-days';
import type { AgendaCopy, CalendarCopy } from './copy';
import { noClassesText } from './no-classes';

// A day's agenda (CAL-F-001): its classes, or why it has none, and its events, each labelled as the
// college's or the student's own. Only their own can be changed.

const TIMETABLE = '/app/timetable' satisfies Route;

export interface AgendaProps {
  copy: Pick<CalendarCopy, 'agenda' | 'kinds'>;
  calendar: StudentCalendar;
  date: IsoDate;
  /** The event whose form is on its way. */
  opening: string | null;
  onEdit: (event: StudentEvent) => void;
  /** What the student can do on this day. */
  children: ReactNode;
  className?: string;
}

export function Agenda({
  copy,
  calendar: { today, days },
  date,
  opening,
  onEdit,
  children,
  className,
}: AgendaProps) {
  const title = useId();
  const day = formatDay(date);
  const events = eventsOn(days.events, date);
  return (
    <Card as="section" aria-labelledby={title} className={`flex flex-col gap-4 ${className ?? ''}`}>
      <h2 id={title} className="text-h3">
        <time dateTime={date}>{date === today ? fill(copy.agenda.today, { day }) : day}</time>
      </h2>
      <Part title={copy.agenda.classes}>
        <Classes copy={copy.agenda} plan={dayPlan(date, days)} />
      </Part>
      <Part title={copy.agenda.events}>
        {events.length === 0 && <p className="text-ink-2">{copy.agenda.noEvents}</p>}
        {events.length > 0 && (
          <ul className="flex flex-col gap-4">
            {events.map((event) => (
              <EventItem
                key={event.id}
                copy={copy}
                event={event}
                opening={event.id === opening}
                onEdit={onEdit}
              />
            ))}
          </ul>
        )}
      </Part>
      {children}
    </Card>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-small font-semibold text-ink-2">{title}</h3>
      {children}
    </div>
  );
}

function Classes({ copy, plan }: { copy: AgendaCopy; plan: DayPlan<TimetableClass> }) {
  if (plan.noClasses?.why === 'noTimetable') {
    return (
      <div>
        <p className="text-ink-2">{copy.noTimetable}</p>
        <Link
          href={TIMETABLE}
          className="flex min-h-[44px] items-center gap-2 rounded-6 font-semibold underline"
        >
          {copy.addClasses}
          <LinkIcon />
        </Link>
      </div>
    );
  }
  if (plan.noClasses !== null) {
    return <p className="text-ink-2">{noClassesText(plan.noClasses, copy.noClasses)}</p>;
  }
  return (
    <ul className="flex flex-col gap-3">
      {plan.classes.map(({ id, subject, startsAt, endsAt, room }) => (
        <li key={id} className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="mt-2 size-3 shrink-0 rounded-full"
            style={{ background: subjectColor(subject.colorIndex) }}
          />
          <div className="min-w-0">
            <p className="font-semibold wrap-anywhere">{subject.shortName}</p>
            <p className="flex flex-wrap gap-x-3 text-small text-ink-2">
              <span>
                {fill(copy.range, { start: formatTime(startsAt), end: formatTime(endsAt) })}
              </span>
              {room !== null && <span className="wrap-anywhere">{room}</span>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

interface EventItemProps extends Pick<AgendaProps, 'copy' | 'onEdit'> {
  event: StudentEvent;
  /** Its form is on its way. */
  opening: boolean;
}

function EventItem({ copy: { agenda: copy, kinds }, event, opening, onEdit }: EventItemProps) {
  const { id, title, kind, startsOn, endsOn, note, source } = event;
  const own = source === 'personal';
  return (
    <li className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-semibold wrap-anywhere">{title}</p>
        <p className="flex flex-wrap items-center gap-2 text-small text-ink-2">
          <DayChip tint={kind}>{kinds[kind]}</DayChip>
          <span>{own ? copy.personal : copy.official}</span>
        </p>
        {endsOn > startsOn && (
          <p className="text-small text-ink-2">
            {fill(copy.range, { start: formatDay(startsOn), end: formatDay(endsOn) })}
          </p>
        )}
        {note !== null && <p className="text-small whitespace-pre-line wrap-anywhere">{note}</p>}
      </div>
      {own && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={fill(copy.editNamed, { title })}
          data-event={id}
          loading={opening}
          onClick={() => {
            onEdit(event);
          }}
        >
          {copy.edit}
        </Button>
      )}
    </li>
  );
}
