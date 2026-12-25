'use client';
import type { Mark } from '@attendo/core';
import { useState } from 'react';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import type { MarkRefusal, MarkTarget } from '../mark-store';
import { withMark, type TermMarks } from '../term-marks';

/** Why a press saved nothing: a rule refused it, or the device couldn't save it. */
export type MarkError = MarkRefusal | 'SYS-900';

interface Press<Target> {
  target: Target;
  mark: Mark | null;
  /** The device has it, so what is read from it next does too. */
  saved: boolean;
}

interface Failure<Target> {
  target: Target;
  code: MarkError;
}

/** `Target`: what a press was on, with what the screen wants back of it if the press fails. */
export interface Marking<Target extends MarkTarget> {
  /** What the device has, with the presses that aren't read back from it yet. */
  shown: TermMarks | null;
  /** Makes the day's mark this one; null for none. Gives why nothing was saved; null once it is. */
  mark: (target: Target, mark: Mark | null) => Promise<MarkError | null>;
  /** The presses that saved nothing: the last one on a subject's day, until it is pressed again. */
  failures: readonly Failure<Target>[];
}

async function save(...press: [userId: string, target: MarkTarget, mark: Mark | null]) {
  const { saveMark } = await import('../mark-store');
  return saveMark(...press);
}

/**
 * Marking that shows at the tap (PERF-N-004): saving on the device and reading it back takes over
 * 100 ms on a slow phone. `device` is what is read from it, a new object for every change. A press
 * stands until the device has given it back; one that saved nothing is taken back.
 */
export function useMarking<Target extends MarkTarget>(device: TermMarks | null): Marking<Target> {
  const { userId } = useDeviceSync();
  const [presses, setPresses] = useState<readonly Press<Target>[]>([]);
  const [failures, setFailures] = useState<readonly Failure<Target>[]>([]);

  const [read, setRead] = useState(device);
  if (device !== read) {
    setRead(device);
    setPresses(presses.filter((press) => !press.saved));
  }

  const shown =
    device && presses.reduce((term, { target, mark }) => withMark(term, target, mark), device);

  return {
    shown,
    failures,
    mark(target, mark) {
      const press: Press<Target> = { target, mark, saved: false };
      const ofOthers = (all: readonly Failure<Target>[]) =>
        all.filter(({ target: { subjectId, date } }) => {
          return subjectId !== target.subjectId || date !== target.date;
        });
      setPresses((all) => [...all, press]);
      setFailures(ofOthers);
      return save(userId, target, mark)
        .catch((error: unknown) => {
          reportLazily(error);
          return 'SYS-900' as const;
        })
        .then((refusal) => {
          if (refusal === null) {
            setPresses((all) =>
              all.map((one) => (one === press ? { ...press, saved: true } : one)),
            );
            setFailures(ofOthers);
          } else {
            setPresses((all) => all.filter((one) => one !== press));
            setFailures((all) => [...ofOthers(all), { target, code: refusal }]);
          }
          return refusal;
        });
    },
  };
}
