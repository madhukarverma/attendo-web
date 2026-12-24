'use client';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { Mascot } from '@attendo/ui/components/mascot';
import type { ErrorInfo } from 'next/error';
import Link from 'next/link';
import { useEffect, useTransition } from 'react';
import { helpHref } from './copy';
import { useErrorCopy } from './error-copy';
import { reportLazily } from './sentry/report-lazily';

// What stands in for a page that failed (PUB-F-002, 9.12), through each layout's error.tsx: what
// happened, the code with its help link and "Try again". The layout is still around it, so in the
// app a student can open another screen. The error goes to Sentry (scrubbed, spec 16) once.

export function ErrorScreen({ error, reset, retry }: ErrorInfo) {
  const copy = useErrorCopy();
  const [trying, startTrying] = useTransition();
  // An error of the server's comes with a digest, never with its own text.
  const code = error instanceof Error && 'digest' in error ? 'SYS-500' : 'SYS-900';
  useEffect(() => {
    reportLazily(error, code);
  }, [error, code]);
  // The layout always provides the words; without them, still never a blank page (9.12).
  if (copy === null) {
    return (
      <main id="main" className="mx-auto max-w-prose px-4 py-16">
        <h1 className="font-display text-h1">{code}</h1>
      </main>
    );
  }
  return (
    <main id="main" className="mx-auto flex max-w-prose flex-col items-start gap-4 px-4 py-16">
      <Mascot kind="phosphate" mood="sad" size={96} />
      <h1 className="font-display text-h1">{copy.title}</h1>
      <p className="text-ink-2">{copy.text}</p>
      <ErrorNote
        announce
        message={copy.codes[code]}
        code={code}
        report={{ href: helpHref(code), label: copy.reportProblem }}
      />
      <div className="flex flex-wrap gap-3">
        <Button
          loading={trying}
          onClick={() => {
            // Drawing the page again (`reset`) can't bring a script or an answer that never came,
            // so the server is asked for it (`retry`). Offline that would leave the app for the
            // browser's own error page.
            startTrying(navigator.onLine ? retry : reset);
          }}
        >
          {copy.retry}
        </Button>
        {copy.home !== undefined && (
          <Link href="/" className="ui-button ui-button--secondary">
            <span className="ui-button__label">{copy.home}</span>
          </Link>
        )}
      </div>
    </main>
  );
}
