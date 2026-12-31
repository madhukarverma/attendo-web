'use client';
import type { EventDetails } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { useChanges, type Changes } from '../../../lib/form-sheet/use-changes';
import { useToast } from '../../../lib/toasts';
import type { StudentEvent } from '../college-events';
import type { EventsCopy } from '../components/copy';

export interface EventChanges extends Omit<Changes<'form' | 'undo'>, 'save' | 'say'> {
  /** `then` runs once the device has the change, here and below. */
  add: (details: EventDetails, then: () => void) => void;
  edit: (event: StudentEvent, details: EventDetails, then: () => void) => void;
  /** At once, without asking: a toast offers "Undo" (20.6). */
  remove: (event: StudentEvent, then: () => void) => void;
  /** The event that is being edited here was deleted meanwhile, on another device or in another tab. */
  deletedElsewhere: (event: StudentEvent) => void;
}

const loadStore = () => import('../event-store');

/**
 * What a student changes about their own events (CAL-F-002), through event-store.ts. `onShow` is
 * told when one was added, changed or brought back, so that the page can show it.
 */
export function useEventChanges(
  userId: string,
  copy: EventsCopy,
  onShow: (event: Pick<EventDetails, 'startsOn' | 'endsOn'>) => void,
): EventChanges {
  const { save, say, ...changes } = useChanges<'form' | 'undo'>();
  const toast = useToast('events');

  function deletedElsewhere({ title }: StudentEvent) {
    say('');
    toast(fill(copy.deletedElsewhere, { title }));
  }

  function offerUndo(event: StudentEvent) {
    toast(fill(copy.deleted, { title: event.title }), {
      label: copy.undo,
      onClick() {
        save(
          'undo',
          () =>
            loadStore()
              .then(({ restoreEvent }) => restoreEvent(userId, event.id))
              .catch((error: unknown) => {
                // The page says that it failed; the way to try again stays.
                offerUndo(event);
                throw error;
              }),
          (row) => (row === null ? '' : fill(copy.added, { title: event.title })),
          (row) => {
            if (row !== null) onShow({ startsOn: row.starts_on, endsOn: row.ends_on });
          },
        );
      },
    });
  }

  return {
    ...changes,
    add(details, then) {
      save(
        'form',
        async () => (await loadStore()).addEvent(userId, details),
        fill(copy.added, { title: details.title }),
        () => {
          onShow(details);
          then();
        },
      );
    },
    edit(event, details, then) {
      save(
        'form',
        async () => (await loadStore()).editEvent(userId, event.id, details),
        (row) => (row === null ? '' : fill(copy.saved, { title: details.title })),
        (row) => {
          if (row === null) deletedElsewhere(event);
          else onShow(details);
          then();
        },
      );
    },
    remove(event, then) {
      save(
        'form',
        async () => (await loadStore()).deleteEvent(userId, event.id),
        // The toast says it.
        '',
        () => {
          offerUndo(event);
          then();
        },
      );
    },
    deletedElsewhere,
  };
}
