'use client';
import { useState } from 'react';
import { reportLazily } from '../sentry/report-lazily';

export interface Changes<Kind extends string = 'form'> {
  /** One is on its way to the device; until it is there no other starts. */
  pending: boolean;
  /** Which kind the last one was, when it couldn't be saved (SYS-900), until the next one. */
  failed: Kind | null;
  /** What the last one did, for a screen reader. */
  status: string;
  /**
   * Runs `task`, which writes on this device, unless one is still on its way. Once the device has
   * the change, `done` is its status and `then` runs; both can go by what the task gave back.
   */
  save: <T>(
    kind: Kind,
    task: () => Promise<T>,
    done: string | ((result: T) => string),
    then: (result: T) => void,
  ) => void;
  /** Something else happened that the student has to hear of, such as on another device. */
  say: (status: string) => void;
  /** The failure is no longer said. */
  forget: () => void;
}

/**
 * What a student changes about rows of their own, such as subjects, classes or events, one change
 * at a time. Each goes to the device database first (4.4.4), so what is read from it shows the
 * change at once, offline too. A sheet's form saves with the kind `form` (use-form-sheet.ts).
 */
export function useChanges<Kind extends string = 'form'>(): Changes<Kind> {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState<Kind | null>(null);
  const [status, setStatus] = useState('');
  return {
    pending,
    failed,
    status,
    save(kind, task, done, then) {
      if (pending) return;
      setPending(true);
      setFailed(null);
      // Said again when it's the same as before.
      setStatus('');
      task()
        .then(
          (result) => {
            setStatus(typeof done === 'string' ? done : done(result));
            then(result);
          },
          (error: unknown) => {
            reportLazily(error);
            setFailed(kind);
          },
        )
        .finally(() => {
          setPending(false);
        });
    },
    say(words) {
      setFailed(null);
      setStatus(words);
    },
    forget() {
      setFailed(null);
    },
  };
}
