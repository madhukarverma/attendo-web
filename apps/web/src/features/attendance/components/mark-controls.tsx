'use client';
import {
  canToggleDouble,
  tapStatus,
  toggleDouble,
  type IsoDate,
  type Mark,
  type MarkStatus,
} from '@attendo/core';
import { Chip } from '@attendo/ui/components/chip';
import { MarkButtons } from '@attendo/ui/components/mark-buttons';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import type { MarkingCopy } from './copy';

// ×2 and the three buttons that mark a subject's day (spec 8.4). ×2 comes before them, so the
// keyboard goes as the eye does. They are two cells of the grid they stand in: a phone gives the
// buttons a line of their own, and a wider list puts them after ×2.

const STATUSES: readonly MarkStatus[] = ['present', 'absent', 'cancelled'];

export interface MarkControlsProps {
  copy: MarkingCopy;
  /** The subject's short name. */
  name: string;
  date: IsoDate;
  /** The day's mark; null for none. */
  mark: Mark | null;
  readOnly: boolean;
  /** What a press makes of the day's mark, from the one shown; null for none. */
  onMark: (mark: Mark | null) => void;
}

export function MarkControls({ copy, name, date, mark, readOnly, onMark }: MarkControlsProps) {
  return (
    <>
      <Chip
        className="justify-self-end"
        selected={mark?.sessions === 2}
        disabled={readOnly || !canToggleDouble(mark)}
        aria-label={fill(copy.doubleOf, { name })}
        onClick={() => {
          onMark(toggleDouble(mark));
        }}
      >
        {copy.double}
      </Chip>
      <MarkButtons
        className="col-span-2 @2xl:col-span-1"
        label={fill(copy.marksOf, { name, day: formatDay(date) })}
        options={STATUSES.map((value) => ({ value, label: copy.statuses[value] }))}
        value={mark?.status ?? null}
        disabled={readOnly}
        onPress={(status) => {
          onMark(tapStatus(mark, status));
        }}
      />
    </>
  );
}
