'use client';
import { Spinner } from '@attendo/ui/components/spinner';
import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';

// What a link shows from the press until the page it leads to arrives (PERF-N-004): a page of the
// app is made for each request, so on a slow connection nothing else would answer the press.

/** A link's icon, or a spinner in its place. Without an icon it's only the spinner. */
export function LinkIcon({ children }: { children?: ReactNode }) {
  return useLinkStatus().pending ? <Spinner /> : children;
}

/** The label of a link that looks like a button, or a spinner over it, as a loading Button has. */
export function LinkLabel({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <>
      <span className="ui-button__label">{children}</span>
      {pending && (
        <span className="ui-button__overlay">
          <Spinner />
        </span>
      )}
    </>
  );
}
