'use client';
import { swipeKeyAction } from '@attendo/core';
import { useEffect, useEffectEvent } from 'react';

type SwipeAction = NonNullable<ReturnType<typeof swipeKeyAction>>;

/**
 * Swipe mode's keys (spec 8.4): the arrows swipe, and Ctrl+Z or ⌘Z undoes, wherever on the page the
 * focus is, or nowhere. The strip of days, the date field and the switch between List and Swipe have arrow keys of
 * their own, for a student who came to them with the Tab key; a mouse or a finger leaves the focus
 * there too, and then the arrows are the cards'.
 */
export function useSwipeKeys(act: (action: SwipeAction) => void): void {
  const press = useEffectEvent((event: KeyboardEvent, tabbed: boolean) => {
    const action = swipeKeyAction(event);
    if (action === null || event.defaultPrevented) return;
    const { target } = event;
    if (target !== document.body) {
      if (!(target instanceof Element) || target.closest('main') === null) return;
      if (tabbed && action !== 'undo' && target instanceof HTMLInputElement) return;
    }
    event.preventDefault();
    // Held down, a key comes again and again: one press marks one subject.
    if (!event.repeat) act(action);
  });

  useEffect(() => {
    // The switch may have opened this view with a key.
    let tabbed = document.activeElement?.matches(':focus-visible') ?? false;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') tabbed = true;
      press(event, tabbed);
    };
    const onPointerDown = () => {
      tabbed = false;
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);
}
