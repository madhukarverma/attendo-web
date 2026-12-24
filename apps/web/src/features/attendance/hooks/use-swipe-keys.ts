'use client';
import { swipeKeyAction } from '@attendo/core';
import { useEffect, useEffectEvent } from 'react';

type SwipeAction = NonNullable<ReturnType<typeof swipeKeyAction>>;

/**
 * Swipe mode's keys (spec 8.4): the arrows swipe, and Ctrl+Z or ⌘Z undoes, wherever in the page's
 * `main` the focus is, or nowhere. The strip of days, the date field and the switch between List
 * and Swipe have arrow keys of their own; a mouse or a finger leaves the focus there too, and only
 * then the arrows are the cards'. `act` says whether there was something to mark or to undo.
 */
export function useSwipeKeys(act: (action: SwipeAction) => boolean): void {
  const press = useEffectEvent(act);

  useEffect(() => {
    // Whether a mouse or a finger put the focus where it is, such as on the switch, to open this.
    const { activeElement } = document;
    let pointed =
      activeElement !== document.body && activeElement?.matches(':focus-visible') === false;
    let used = false;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') pointed = false;
      const action = swipeKeyAction(event);
      const { target } = event;
      if (action === null || event.defaultPrevented || !(target instanceof Element)) return;
      if (target !== document.body && target.closest('main') === null) return;
      const field = target instanceof HTMLInputElement;
      if (field && !pointed && action !== 'undo') return;
      // Held down, a key comes again and again: one press marks one subject.
      if (!event.repeat) used = press(action);
      // With nothing to do the arrows scroll the page, but they don't change a field.
      if (used || field) event.preventDefault();
    };
    const onPointerDown = () => {
      pointed = true;
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);
}
