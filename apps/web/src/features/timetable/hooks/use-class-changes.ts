'use client';
import type { SlotDetails } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { useChanges, type Changes } from '../../../lib/form-sheet/use-changes';
import { useToast } from '../../../lib/toasts';
import type { TimetableCopy } from '../components/copy';
import type { TimetableClass } from '../timetable';
import { timeText, weekdayName } from '../week';

export interface ClassChanges extends Omit<Changes, 'save' | 'say'> {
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
  remove: (opened: TimetableClass, then: () => void, undone: (id: string) => void) => void;
}

const loadStore = () => import('../timetable-store');

/** What a student changes about their timetable (TT-F-001), through timetable-store.ts. */
export function useClassChanges(userId: string, copy: TimetableCopy): ClassChanges {
  const { save, say: _say, ...changes } = useChanges();
  const toast = useToast('timetable');

  const keep: ClassChanges['keep'] = (opened, details, name, then) => {
    save(
      'form',
      async () => {
        const store = await loadStore();
        const changed = opened && (await store.editSlot(userId, opened.id, details));
        // One that another device has deleted meanwhile is saved as a new one.
        return changed ?? store.addSlot(userId, details);
      },
      fill(opened === null ? copy.added : copy.saved, {
        name,
        day: weekdayName(details.weekday),
        time: timeText(details, copy.timeRange),
      }),
      ({ id }) => {
        then(id);
      },
    );
  };

  return {
    ...changes,
    keep,
    remove(opened, then, undone) {
      const name = opened.subject.shortName;
      save(
        'form',
        async () => (await loadStore()).deleteSlot(userId, opened.id),
        // The toast says it.
        '',
        () => {
          then();
          toast(fill(copy.deleted, { name }), {
            label: copy.undo,
            onClick() {
              keep(null, opened, name, undone);
            },
          });
        },
      );
    },
  };
}
