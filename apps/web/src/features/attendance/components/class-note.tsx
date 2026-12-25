'use client';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import type { RefObject } from 'react';
import { fill, helpHref } from '../../../lib/copy';
import type { MarkError } from '../hooks/use-marking';
import type { MarkingCopy } from './copy';

export interface ClassNoteProps {
  copy: MarkingCopy;
  code: MarkError;
  /** The subject it is about, where it doesn't stand on that subject's card. */
  subject?: string;
  /** Asks again for what couldn't be loaded. */
  retry?: () => void;
  /** Takes the focus then: the note goes, and the button with it. */
  next?: RefObject<HTMLElement | null>;
}

/** Why a mark saved nothing, or what couldn't be loaded (spec 9.12). */
export function ClassNote({ copy, code, subject, retry, next }: ClassNoteProps) {
  const message = copy.errors[code];
  return (
    <ErrorNote
      announce
      message={subject === undefined ? message : fill(copy.about, { name: subject, message })}
      code={code}
      report={{ href: helpHref(code), label: copy.reportProblem }}
      action={
        retry && (
          <Button
            variant="secondary"
            onClick={() => {
              next?.current?.focus();
              retry();
            }}
          >
            {copy.retry}
          </Button>
        )
      }
    />
  );
}
