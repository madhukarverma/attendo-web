'use client';
import type { SlotDetails, SlotTimes } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { useChanges, type Changes } from '../../../lib/form-sheet/use-changes';
import { useToast } from '../../../lib/toasts';
import type { TimetableCopy } from '../components/copy';
import type { TimetableClass } from '../timetable';
import { timeText, weekdayName } from '../week';

export interface ClassChanges extends Omit<Changes<'form' | 'undo'>, 'save' | 'say'> {
  /**
   * Saves a class of the week: a change to `opened`, or a new one for null. `then` runs with its ID
   * once the device has it.
   */
  keep: (
    opened: TimetableClass | null,
    details: SlotDetails,
    name: string,
    then: (id: string) => void,
  ) => void;
  /** Takes a class away. A toast says so, and can bring it back: `undone` then runs with its ID. */
  remove: (gone: TimetableClass, then: () => void, undone: (id: string) => void) => void;
}

const loadStore = () => import('../timetable-store');

/** What a student changes about their timetable (TT-F-001), through timetable-store.ts. */
export function useClassChanges(userId: string, copy: TimetableCopy): ClassChanges {
  const { save, say: _say, ...changes } = useChanges<'form' | 'undo'>();
  const toast = useToast('timetable');

  function said(words: string, name: string, times: SlotTimes): string {
    const { weekday } = times;
    return fill(words, { name, day: weekdayName(weekday), time: timeText(times, copy.timeRange) });
  }

  function offerUndo(gone: TimetableClass, undone: (id: string) => void) {
    const { id, subject } = gone;
    const name = subject.shortName;
    toast(fill(copy.deleted, { name }), {
      label: copy.undo,
      onClick() {
        save(
          'undo',
          () =>
            loadStore()
              .then(({ restoreSlot }) => restoreSlot(userId, id))
              .catch((error: unknown) => {
                // The page says that it failed; the way to try again stays.
                offerUndo(gone, undone);
                throw error;
              }),
          (row) => {
            if (row === null) return '';
            const { weekday, starts_at: startsAt, ends_at: endsAt } = row;
            return said(copy.added, name, { weekday, startsAt, endsAt });
          },
          () => {
            undone(id);
          },
        );
      },
    });
  }

  return {
    ...changes,
    keep(opened, details, name, then) {
      save(
        'form',
        async () => {
          const store = await loadStore();
          const changed = opened && (await store.editSlot(userId, opened.id, details));
          // One that another device has deleted meanwhile is saved as a new one.
          return changed ?? store.addSlot(userId, details);
        },
        said(opened === null ? copy.added : copy.saved, name, details),
        ({ id }) => {
          then(id);
        },
      );
    },
    remove(gone, then, undone) {
      save(
        'form',
        async () => (await loadStore()).deleteSlot(userId, gone.id),
        // The toast says it.
        '',
        () => {
          then();
          offerUndo(gone, undone);
        },
      );
    },
  };
}
