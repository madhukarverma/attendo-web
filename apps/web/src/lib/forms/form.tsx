'use client';
import { useRef, type ComponentProps, type RefObject } from 'react';
import { useEarlyInput } from './use-early-input';

// Every form in the app; a lint rule bans a raw <form>. On a slow connection a form shows before
// its scripts arrive, and the browser would then send it by itself: what was typed, passwords
// too, would be in the address, the browser's history and the server's logs (SEC-S-024). With a
// function as its action, React's inline script holds the press until the form works, and what
// was typed by then is kept (use-early-input.ts).

interface FormProps extends Omit<ComponentProps<'form'>, 'action' | 'method' | 'onReset' | 'ref'> {
  ref?: RefObject<HTMLFormElement | null>;
}

export function Form({ ref, onSubmit, ...props }: FormProps) {
  const own = useRef<HTMLFormElement>(null);
  const form = ref ?? own;
  const submitted = useRef(false);
  useEarlyInput(form);

  /** React calls it for each press it held. They count as one, or none if a later press was first. */
  function submitHeldPress(): void {
    if (!submitted.current) form.current?.requestSubmit();
  }

  return (
    // eslint-disable-next-line no-restricted-syntax -- The one raw form, which every other form uses.
    <form
      {...props}
      ref={form}
      action={submitHeldPress}
      onSubmit={(event) => {
        submitted.current = true;
        onSubmit?.(event);
      }}
      // React resets a form after its action; this one still shows what was typed.
      onReset={(event) => {
        event.preventDefault();
      }}
    />
  );
}
