'use client';
import type { IsoDate, Mark } from '@attendo/core';
import { Card } from '@attendo/ui/components/card';
import { CaretRightIcon } from '@phosphor-icons/react/ssr';
import type { Route } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LinkIcon } from '../../../lib/link-status';
import type { ClassRow } from '../class-rows';
import type { ClassesCopy } from './copy';
import { GrowingName } from './growing-name';
import { MarkControls } from './mark-controls';
import { classTimesText, lineText, percentText, toneText } from './mark-text';
import { ToneChip } from './tone-chip';

// A subject on the Classes screen (spec 8.4): its short and full name, when its classes are, its
// percent with what that means (9.2), the status line (5.1), and what marks the day. The list is
// the container its width is measured by: on a phone the buttons have a line of their own, and with
// room for it all of it is one line. Only the name leads to the subject's page, so a press beside a
// button doesn't.

export interface SubjectCardProps {
  copy: ClassesCopy;
  row: ClassRow;
  /** The subject's page. */
  href: Route;
  date: IsoDate;
  /** For a day that can't be marked (ATT-F-012); the screen says why, above the cards. */
  dayReadOnly: boolean;
  /** What a press makes of the day's mark, from the one on the card; null for none. */
  onMark: (row: ClassRow, mark: Mark | null) => void;
  /** The note on a press that changed nothing. */
  note?: ReactNode;
}

export function SubjectCard({
  copy,
  row,
  href,
  date,
  dayReadOnly,
  onMark,
  note,
}: SubjectCardProps) {
  return (
    <Card
      as="li"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 gap-y-3 @2xl:grid-cols-[minmax(0,1fr)_auto_20rem] @2xl:items-center @4xl:grid-cols-[minmax(0,1fr)_4rem_16rem_auto_20rem] @5xl:grid-cols-[minmax(0,1fr)_4rem_18rem_auto_20rem]"
    >
      {/* Not fetched ahead: every visit would ask the server for every subject (OPS-N-006). */}
      <Link
        href={href}
        prefetch={false}
        className="min-h-[44px] min-w-0 rounded-6 @2xl:col-span-2 @4xl:col-span-1"
      >
        <h2 className="flex items-center gap-1 text-h3 [&>.ui-spinner]:ml-1">
          <GrowingName id={row.id} name={row.shortName} />
          <LinkIcon>
            <CaretRightIcon size={20} weight="bold" className="text-ink-2" aria-hidden />
          </LinkIcon>
        </h2>
        <p className="text-small text-ink-2">{row.name}</p>
        {row.classes.length > 0 && (
          <p className="text-small">{classTimesText(row.classes, copy)}</p>
        )}
      </Link>
      <p className="self-start justify-self-end font-display text-h2 tabular-nums @4xl:self-center">
        {percentText(row)}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <ToneChip tone={row.tone}>{toneText(row, copy.tones)}</ToneChip>
        <p className="text-small">{lineText(row, copy.lines)}</p>
      </div>
      <MarkControls
        copy={copy}
        name={row.shortName}
        date={date}
        mark={row.mark}
        readOnly={dayReadOnly || row.archived}
        onMark={(mark) => {
          onMark(row, mark);
        }}
      />
      {note !== undefined && <div className="col-span-full">{note}</div>}
    </Card>
  );
}
