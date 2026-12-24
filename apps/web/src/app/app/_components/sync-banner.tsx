'use client';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { useRef, useState } from 'react';
import { helpHref } from '../../../lib/copy';
import { signInFor } from '../../../lib/routing/access';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync, useSyncProblem } from '../../../lib/sync/sync-provider';
import type { ShellCopy } from './shell-copy';

// 4.4.5, 4.4.9: the banner under the header, on every page, while the student's changes stay on this
// device until they do something: sign in again (SYNC-202), or send what the server refused five
// times once more (SYNC-204). A server out of reach (SYNC-201) has none: sync goes on by itself,
// and the chip says it.

export function SyncBanner({ copy, pathname }: { copy: ShellCopy['sync']; pathname: string }) {
  const problem = useSyncProblem();
  const device = useDeviceSync();
  const [busy, setBusy] = useState(false);
  const place = useRef<HTMLDivElement>(null);

  async function send() {
    setBusy(true);
    try {
      await device.retry();
      // The button goes with the note: the keyboard goes on from here, not from the page's top.
      place.current?.focus();
    } catch (error) {
      reportLazily(error);
    }
    setBusy(false);
  }

  return (
    <div ref={place} tabIndex={-1} className="mx-auto max-w-[1200px] px-4 outline-none">
      {problem !== null && (
        <ErrorNote
          announce
          className="mt-4"
          message={copy.problems[problem]}
          code={problem}
          report={{ href: helpHref(problem), label: copy.reportProblem }}
          action={
            problem === 'SYNC-202' ? (
              // A full load: nothing of the ended session stays in memory.
              <a href={signInFor(pathname)} className="ui-button ui-button--secondary">
                {copy.signIn}
              </a>
            ) : (
              <Button variant="secondary" loading={busy} onClick={() => void send()}>
                {copy.retry}
              </Button>
            )
          }
        />
      )}
    </div>
  );
}
