'use client';
import { useLayoutEffect, useRef, type RefObject } from 'react';

// On a slow connection a page shows before its scripts arrive. What a student types or ticks by
// then stays on the screen, but React takes the fields over without telling their onChange: a
// form would send empty fields, and the help search would filter nothing. The same goes for what
// the browser fills in by itself, a saved password or the fields after a reload.

/** React's own note of a field's last value; an event that brings nothing new is ignored. */
interface ReactInput extends HTMLInputElement {
  _valueTracker?: { setValue: (value: string) => void };
}

function tell(input: ReactInput, before: string, event: 'click' | 'input'): void {
  input._valueTracker?.setValue(before);
  input.dispatchEvent(new Event(event, { bubbles: true }));
}

/** Tells the field's onChange, if the field no longer holds what the server rendered. */
function replayOf(input: HTMLInputElement): (() => void) | null {
  if (input.type === 'checkbox' || input.type === 'radio') {
    const { checked } = input;
    // Of two radios that changed, the one now picked speaks for the group.
    if (checked === input.defaultChecked || (input.type === 'radio' && !checked)) return null;
    return () => {
      input.checked = checked;
      tell(input, String(!checked), 'click');
    };
  }
  const { value, defaultValue } = input;
  if (value === defaultValue) return null;
  return () => {
    // Only if React put it back: writing would move the cursor of a student who goes on typing.
    if (input.value !== value) input.value = value;
    tell(input, defaultValue, 'input');
  };
}

/** `container` holds the fields; they are looked at once, when it is first on the page. */
export function useEarlyInput(container: RefObject<HTMLElement | null>): void {
  const done = useRef(false);
  useLayoutEffect(() => {
    if (done.current) return;
    done.current = true;
    // Once this commit is over, so that React renders each change before the next field is told.
    queueMicrotask(() => {
      // All are read first: each render puts back the fields React hasn't heard of yet.
      const replays = Array.from(container.current?.querySelectorAll('input') ?? [], replayOf);
      for (const replay of replays) replay?.();
    });
  }, [container]);
}
