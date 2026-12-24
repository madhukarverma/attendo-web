'use client';
import type { Mark } from '@attendo/core';
import { useState } from 'react';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import type { MarkRefusal, MarkTarget } from '../mark-store';
import { markOn, withMark, type MarkChange, type TermMarks } from '../term-marks';

/** Why a press saved nothing: a rule refused it, or the device couldn't save it. */
export type MarkError = MarkRefusal | 'SYS-900';

interface Press {
  target: MarkTarget;
  /** What the press makes of the day's mark. */
  mark: Mark | null;
  /** The device has it, so what is read from it next does too. */
  saved: boolean;
}

export interface Marking {
  /** What the device has, with the presses that aren't read back from it yet. */
  shown: TermMarks | null;
  mark: (target: MarkTarget, change: MarkChange) => void;
  /** The last press that saved nothing, until its subject is marked. */
  failure: { target: MarkTarget; code: MarkError } | null;
}

async function save(userId: string, target: MarkTarget, change: MarkChange) {
  const { changeMark } = await import('../mark-store');
  return changeMark(userId, target, change);
}

/**
 * Marking that shows at the tap (PERF-N-004): saving on the device and reading it back takes over
 * 100 ms on a slow phone. `device` is what is read from it, a new object for every change. A press
 * stands until the device has given it back; one that saved nothing is taken back.
 */
export function useMarking(device: TermMarks | null): Marking {
  const { userId } = useDeviceSync();
  const [presses, setPresses] = useState<readonly Press[]>([]);
  const [failure, setFailure] = useState<Marking['failure']>(null);

  const [read, setRead] = useState(device);
  if (device !== read) {
    setRead(device);
    setPresses(presses.filter((press) => !press.saved));
  }

  const shown =
    device && presses.reduce((term, { target, mark }) => withMark(term, target, mark), device);

  return {
    shown,
    failure,
    mark(target, change) {
      if (shown === null) return;
      const press: Press = { target, mark: change(markOn(shown, target)), saved: false };
      setPresses((all) => [...all, press]);
      void save(userId, target, change)
        .catch((error: unknown) => {
          reportLazily(error);
          return 'SYS-900' as const;
        })
        .then((result) => {
          const refused = typeof result === 'string';
          setPresses((all) =>
            refused
              ? all.filter((one) => one !== press)
              : all.map((one) =>
                  one === press ? { target, mark: result.mark, saved: true } : one,
                ),
          );
          setFailure((last) => {
            if (refused) return { target, code: result };
            return last?.target.subjectId === target.subjectId ? null : last;
          });
        });
    },
  };
}
