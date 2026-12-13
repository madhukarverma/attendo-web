'use client';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { Mascot } from '@attendo/ui/components/mascot';
import Link from 'next/link';
import { useEffect } from 'react';
import { useErrorCopy } from './error-copy';

// The 500 page for the public pages (PUB-F-002): what happened, the code SYS-500 with its help
// link, "Try again" and a way home. The error goes to Sentry (scrubbed, spec 16) once.

export interface PublicErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export function PublicError({ error, reset }: PublicErrorProps) {
  const copy = useErrorCopy();
  useEffect(() => {
    void import('../../../lib/sentry/report')
      .then(({ reportError }) => {
        reportError(error, 'SYS-500');
      })
      .catch(() => undefined);
  }, [error]);
  // The public layout always provides the words; without them, still never a blank page (9.12).
  if (copy === null) {
    return (
      <main id="main" className="mx-auto max-w-prose px-4 py-16">
        <h1 className="font-display text-h1">SYS-500</h1>
      </main>
    );
  }
  return (
    <main id="main" className="mx-auto flex max-w-prose flex-col items-start gap-4 px-4 py-16">
      <Mascot kind="phosphate" mood="sad" size={96} />
      <h1 className="font-display text-h1">{copy.title}</h1>
      <p className="text-ink-2">{copy.text}</p>
      <ErrorNote
        message={copy.code}
        code="SYS-500"
        report={{ href: '/help/errors/SYS-500', label: copy.reportProblem }}
      />
      <div className="flex flex-wrap gap-3">
        <button type="button" className="ui-button ui-button--primary" onClick={reset}>
          <span className="ui-button__label">{copy.retry}</span>
        </button>
        <Link href="/" className="ui-button ui-button--secondary">
          <span className="ui-button__label">{copy.home}</span>
        </Link>
      </div>
    </main>
  );
}
