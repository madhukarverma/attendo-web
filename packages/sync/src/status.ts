// The sync chip in the app header (spec 4.4.8). Information only: it never blocks the UI. The
// words live in apps/web/messages/en.json under these states; the chip shows the code with them.

export type SyncChip =
  | { state: 'saved' }
  | { state: 'saving' }
  | { state: 'offline' }
  | { state: 'problem'; code: 'SYNC-204' };

export interface SyncChipInput {
  pending: number;
  dead: number;
  pushing: boolean;
  online: boolean;
}

export function syncChip({ pending, dead, pushing, online }: SyncChipInput): SyncChip {
  if (dead > 0) return { state: 'problem', code: 'SYNC-204' };
  if (pending > 0 && !online) return { state: 'offline' };
  // Waiting for the 2-second push counts as saving too.
  if (pushing || pending > 0) return { state: 'saving' };
  return { state: 'saved' };
}
