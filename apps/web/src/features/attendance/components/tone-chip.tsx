import type { AttendanceTone } from '@attendo/core';
import { StaticChip } from '@attendo/ui/components/chip';
import { CheckCircleIcon, WarningIcon, WarningOctagonIcon } from '@phosphor-icons/react/ssr';
import { fill } from '../../../lib/copy';
import { formatPercent } from '../../../lib/numbers';
import type { MarkingCopy } from './copy';

// What a subject's attendance means (spec 9.2), never by colour alone: the status colour fills the
// icon and tints the chip, and the label says it, with the subject's own target. It has no border,
// so it doesn't look like the ×2 button beside it (9.5: chunky borders are for what can be pressed).

const TONES = {
  onTrack: { icon: CheckCircleIcon, chip: 'bg-ok/12', colour: 'text-ok' },
  close: { icon: WarningIcon, chip: 'bg-warn/12', colour: 'text-warn' },
  below: { icon: WarningOctagonIcon, chip: 'bg-bad/12', colour: 'text-bad' },
} as const;

export interface ToneChipProps {
  tone: AttendanceTone;
  targetPercent: number;
  labels: MarkingCopy['tones'];
}

export function ToneChip({ tone, targetPercent, labels }: ToneChipProps) {
  const { icon: Icon, chip, colour } = TONES[tone];
  return (
    <StaticChip className={`border-transparent ${chip}`}>
      <Icon size={20} weight="fill" className={colour} aria-hidden />
      {fill(labels[tone], { target: formatPercent(targetPercent) })}
    </StaticChip>
  );
}
