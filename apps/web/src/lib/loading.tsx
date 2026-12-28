import type { ReactNode } from 'react';

/** What a screen waits for (spec 9.12): its data, or a part of it that is a chunk of its own. */
export type Loaded<T> =
  | { state: 'loading' }
  | { state: 'ready'; value: T }
  /** Reported already. `retry` asks again, for the note's "Try again". */
  | { state: 'failed'; retry: () => void };

// A screen, or a part of one, whose data isn't there yet (spec 9.12): blocks the size of what they
// stand for after 150 ms, so a fast load doesn't flash, and "Still loading. Check your
// connection." after 10 seconds, kept in sight above a phone's navigation when the blocks are
// longer than the screen. The delays are CSS (globals.css), so this adds no JavaScript to a server
// page. A screen reader hears both words: they stand outside the part that is busy, since it may
// keep quiet about that one.

export interface LoadingProps {
  label: string;
  slowNote: string;
  /** How the skeletons are laid out, in a flex column; the note below them takes the same gap. */
  className: string;
  testId: string;
  /** The skeletons. */
  children: ReactNode;
}

export function Loading({ label, slowNote, className, testId, children }: LoadingProps) {
  return (
    <div className={className}>
      <p role="status" className="sr-only">
        {label}
      </p>
      <div aria-busy="true" className={`reveal-after-150ms ${className}`} data-testid={testId}>
        {children}
      </div>
      <p
        role="status"
        className="sticky bottom-[calc(var(--ui-nav-clearance)+var(--ui-toast-room))] -mx-3 self-start"
      >
        <span className="reveal-after-10s block rounded-full bg-paper px-3 py-1 text-ink-2">
          {slowNote}
        </span>
      </p>
    </div>
  );
}
