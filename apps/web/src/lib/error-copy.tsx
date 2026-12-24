'use client';
import { createContext, use, type ReactNode } from 'react';

// The error screen needs its words before anything has failed: an error boundary is a client
// component and can't read en.json on the server. A layout resolves them and hands them down here,
// so only these few strings reach the browser.

export interface ErrorCopy {
  title: string;
  text: string;
  retry: string;
  reportProblem: string;
  /** What each code says (section 17). */
  codes: Record<'SYS-500' | 'SYS-900', string>;
  /** The way out where no navigation is left on the page: a link to the home page. */
  home?: string;
}

const ErrorCopyContext = createContext<ErrorCopy | null>(null);

export function ErrorCopyProvider({ copy, children }: { copy: ErrorCopy; children: ReactNode }) {
  return <ErrorCopyContext value={copy}>{children}</ErrorCopyContext>;
}

export function useErrorCopy(): ErrorCopy | null {
  return use(ErrorCopyContext);
}
