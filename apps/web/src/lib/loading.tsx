import type { ReactNode } from 'react';

// A screen, or a part of one, whose data isn't there yet (spec 9.12): blocks the size of what they
// stand for after 150 ms, so a fast load doesn't flash, and "Still loading. Check your
// connection." after 10 seconds, kept in sight above a phone's navigation when the blocks are
// longer than the screen. The delays are CSS (globals.css), so this adds no JavaScript to a server
// page. It says it's busy, and a screen reader hears "Loading" once.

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
    <div aria-busy="true" className={className}>
      <p role="status" className="sr-only">
        {label}
      </p>
      <div className={`reveal-after-150ms ${className}`} data-testid={testId}>
        {children}
      </div>
      <p className="reveal-after-10s sticky bottom-(--ui-nav-clearance) -mx-3 self-start rounded-full bg-paper px-3 py-1 text-ink-2">
        {slowNote}
      </p>
    </div>
  );
}
