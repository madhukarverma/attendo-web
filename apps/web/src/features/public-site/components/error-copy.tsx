'use client';
import { createContext, use, type ReactNode } from 'react';

// The public pages' error view needs its words before anything has failed: an error boundary is
// a client component and can't read en.json on the server. The public layout resolves them and
// hands them down here, so only these few strings reach the browser.

export interface ErrorCopy {
  title: string;
  text: string;
  retry: string;
  home: string;
  reportProblem: string;
  /** The SYS-500 message from errors.SYS-500. */
  code: string;
}

const ErrorCopyContext = createContext<ErrorCopy | null>(null);

export function ErrorCopyProvider({ copy, children }: { copy: ErrorCopy; children: ReactNode }) {
  return <ErrorCopyContext value={copy}>{children}</ErrorCopyContext>;
}

export function useErrorCopy(): ErrorCopy | null {
  return use(ErrorCopyContext);
}
