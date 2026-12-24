'use client';
import {
  displayPercent,
  statusLine,
  tapStatus,
  toggleDouble,
  type AttendanceSummary,
  type IsoDate,
  type MarkStatus,
} from '@attendo/core';
import { Card } from '@attendo/ui/components/card';
import { Chip } from '@attendo/ui/components/chip';
import { MarkButtons } from '@attendo/ui/components/mark-buttons';
import type { ReactNode } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { formatPercent } from '../../../lib/numbers';
import type { ClassRow } from '../class-rows';
import type { MarkChange } from '../term-marks';
import type { ClassesCopy } from './copy';
import { ToneChip } from './tone-chip';

// A subject on the Classes screen (spec 8.4): its short and full name, its percent with what that
// means (9.2), the status line (5.1), ×2, and the three buttons that mark the day. ×2 comes before
// them, so the keyboard goes as the eye does. The list is the container its width is measured by:
// on a phone the buttons have a line of their own, and with room for it all of it is one line.

const STATUSES: readonly MarkStatus[] = ['present', 'absent', 'cancelled'];

function lineText(summary: AttendanceSummary, lines: ClassesCopy['lines']): string {
  const line = statusLine(summary);
  return fill(lines[line.kind], 'count' in line ? { count: String(line.count) } : {});
}

export interface SubjectCardProps {
  copy: ClassesCopy;
  row: ClassRow;
  date: IsoDate;
  /** For a day that can't be marked (ATT-F-012); the screen says why, above the cards. */
  readOnly: boolean;
  onChange: (subjectId: string, change: MarkChange) => void;
  /** The note on a press that changed nothing. */
  note?: ReactNode;
}

export function SubjectCard({ copy, row, date, readOnly, onChange, note }: SubjectCardProps) {
  const { shortName, targetPercent, summary } = row;
  return (
    <Card
      as="li"
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 @2xl:grid-cols-[minmax(0,1fr)_auto_20rem] @4xl:grid-cols-[minmax(0,1fr)_4rem_16rem_auto_20rem] @5xl:grid-cols-[minmax(0,1fr)_4rem_18rem_auto_20rem]"
    >
      <div className="min-w-0 @2xl:col-span-2 @4xl:col-span-1">
        <h2 className="text-h3">{shortName}</h2>
        <p className="text-small text-ink-2">{row.name}</p>
      </div>
      <p className="self-start justify-self-end font-display text-h2 tabular-nums @4xl:self-center">
        {formatPercent(displayPercent(summary.percent, targetPercent, 0))}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <ToneChip tone={row.tone} targetPercent={targetPercent} labels={copy.tones} />
        <p className="text-small">{lineText(summary, copy.lines)}</p>
      </div>
      <Chip
        className="self-end justify-self-end @2xl:self-center"
        selected={row.double}
        disabled={readOnly || !row.canDouble}
        aria-label={fill(copy.doubleOf, { name: shortName })}
        onClick={() => {
          onChange(row.id, toggleDouble);
        }}
      >
        {copy.double}
      </Chip>
      <MarkButtons
        key={date}
        className="col-span-2 @2xl:col-span-1"
        label={fill(copy.marksOf, { name: shortName, day: formatDay(date) })}
        options={STATUSES.map((value) => ({ value, label: copy.statuses[value] }))}
        value={row.status}
        disabled={readOnly}
        onPress={(status) => {
          onChange(row.id, (current) => tapStatus(current, status));
        }}
      />
      {note !== undefined && <div className="col-span-full">{note}</div>}
    </Card>
  );
}
