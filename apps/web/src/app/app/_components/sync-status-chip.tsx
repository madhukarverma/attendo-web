'use client';
import type { SyncChip } from '@attendo/sync';
import { StaticChip } from '@attendo/ui/components/chip';
import { useSyncChip } from '../../../lib/sync/sync-provider';
import type { ShellCopy } from './shell-copy';

// 4.4.8: the sync chip in the header. Information only: it never blocks anything. It's a polite
// status region, so a change (offline, a problem) is read out without moving focus.

function chipText(chip: SyncChip, copy: ShellCopy['sync']): string {
  return copy[chip.state];
}

export function SyncStatusChip({ copy }: { copy: ShellCopy['sync'] }) {
  const chip = useSyncChip();
  return (
    <div role="status" aria-label={copy.label} className="min-h-8">
      {chip !== null && <StaticChip data-state={chip.state}>{chipText(chip, copy)}</StaticChip>}
    </div>
  );
}
