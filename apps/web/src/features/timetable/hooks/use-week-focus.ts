'use client';
import { useLayoutEffect, useRef, type FocusEvent, type RefObject } from 'react';

export interface WeekFocus {
  /** Around the week and the button that adds a class. */
  areaRef: RefObject<HTMLDivElement | null>;
  areaHandlers: { onFocus: (event: FocusEvent) => void; onBlur: () => void };
  /** The button that adds a class, wherever it stands. */
  addRef: RefObject<HTMLButtonElement | null>;
  /** Where the focus goes when the sheet has left. */
  openerRef: RefObject<HTMLElement | null>;
  /** Has a class take the focus, at the next render, or as soon as the week has it. */
  focusClass: (id: string) => void;
}

const ADD = 'add';

/**
 * Keeps the focus where it was while the week changes around it (A11Y-N-001). A class that moves to
 * another day has a new button there; one that is gone leaves the focus to the button that adds
 * one, which itself stands somewhere else once the week has a first class. `openedId` is the class
 * in the sheet; null for a new one.
 */
export function useWeekFocus(openedId: string | null): WeekFocus {
  const areaRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLElement>(null);
  /** The class whose button has the focus, or `ADD`; null while it is on something else. */
  const focused = useRef<string | null>(null);

  // Not only when `openedId` changes: the week can change at any render.
  useLayoutEffect(() => {
    const buttonOf = (id: string | null) =>
      (id !== null && areaRef.current?.querySelector<HTMLElement>(`[data-class="${id}"]`)) ||
      addRef.current;
    openerRef.current = buttonOf(openedId);
    if (focused.current === null) return;
    const button = buttonOf(focused.current);
    if (button === document.activeElement) return;
    button?.focus();
    // On a phone, a class of another day is out of sight and takes none.
    if (button !== document.activeElement) addRef.current?.focus();
  });

  return {
    areaRef,
    areaHandlers: {
      onFocus({ target }) {
        const pressed = target.closest<HTMLElement>('[data-class]');
        focused.current = pressed?.dataset.class ?? (target === addRef.current ? ADD : null);
      },
      // React doesn't call it for an element that its own commit takes away.
      onBlur() {
        focused.current = null;
      },
    },
    addRef,
    openerRef,
    focusClass(id) {
      focused.current = id;
    },
  };
}
