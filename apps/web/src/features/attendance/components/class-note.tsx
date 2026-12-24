'use client';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { fill, helpHref } from '../../../lib/copy';
import type { MarkError } from '../hooks/use-marking';
import type { ClassesCopy } from './copy';

export interface ClassNoteProps {
  copy: ClassesCopy;
  code: MarkError;
  /** The subject it is about, where it doesn't stand on that subject's card. */
  subject?: string;
  /** Asks again for what couldn't be loaded. */
  retry?: () => void;
}

/** Why a press on the Classes screen saved nothing, or what couldn't be loaded (spec 9.12). */
export function ClassNote({ copy, code, subject, retry }: ClassNoteProps) {
  const message = copy.errors[code];
  return (
    <ErrorNote
      announce
      message={subject === undefined ? message : fill(copy.about, { name: subject, message })}
      code={code}
      report={{ href: helpHref(code), label: copy.reportProblem }}
      action={
        retry && (
          <Button variant="secondary" onClick={retry}>
            {copy.retry}
          </Button>
        )
      }
    />
  );
}
