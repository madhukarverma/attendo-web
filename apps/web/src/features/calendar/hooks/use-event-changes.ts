'use client';
import type { EventDetails } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { useChanges, type Changes } from '../../../lib/form-sheet/use-changes';
import { useToast } from '../../../lib/toasts';
import type { StudentEvent } from '../college-events';
import type { EventsCopy } from '../components/copy';
import { detailsOf } from '../event-details';

export interface EventChanges extends Omit<Changes<'form' | 'undo'>, 'save' | 'say'> {
  /** `then` runs once the device has the change, here and below. */
  add: (details: EventDetails, then: () => void) => void;
  edit: (event: StudentEvent, details: EventDetails, then: () => void) => void;
  /** At once, without asking: a toast offers "Undo" (MOT-U-002). */
  remove: (event: StudentEvent, then: () => void) => void;
  /** The event that is being edited here was deleted meanwhile, on another device or in another tab. */
  deletedElsewhere: (event: StudentEvent) => void;
}

const loadStore = () => import('../event-store');

/**
 * What a student changes about their own events (CAL-F-002), through event-store.ts. `onShow` is
 * told of an event that was added or changed, so that the page can show it.
 */
export function useEventChanges(
  userId: string,
  copy: EventsCopy,
  onShow: (event: EventDetails) => void,
): EventChanges {
  const { save, say, ...changes } = useChanges<'form' | 'undo'>();
  const toast = useToast('events');

  function add(kind: 'form' | 'undo', details: EventDetails, then?: () => void) {
    save(
      kind,
      async () => (await loadStore()).addEvent(userId, details),
      fill(copy.added, { title: details.title }),
      () => {
        onShow(details);
        then?.();
      },
    );
  }

  function deletedElsewhere({ title }: StudentEvent) {
    say('');
    toast(fill(copy.deletedElsewhere, { title }));
  }

  return {
    ...changes,
    add(details, then) {
      add('form', details, then);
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
          toast(fill(copy.deleted, { title: event.title }), {
            label: copy.undo,
            onClick() {
              add('undo', detailsOf(event));
            },
          });
          then();
        },
      );
    },
    deletedElsewhere,
  };
}
