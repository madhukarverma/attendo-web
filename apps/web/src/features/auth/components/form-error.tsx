import { ErrorNote } from '@attendo/ui/components/error-note';
import type { ReactNode } from 'react';
import { helpHref } from '../../../lib/copy';
import { failureMessage, type FieldsCopy, type ShownCode } from './copy';

// AUTH-F-008: a failed form shows "{message} ({CODE})" above its button, announced when it
// appears, with the "Report this problem" link (9.6). Until the feedback form (FDB-F-001, Stage 8)
// exists, the link opens the code's help page (spec 17).

export interface FormErrorProps {
  copy: FieldsCopy;
  failure: { code: ShownCode; until?: string } | null;
  /** What to do, before the help link, such as "Ask for a new link" for AUTH-103. */
  action?: ReactNode;
}

export function FormError({ copy, failure, action }: FormErrorProps) {
  if (failure === null) return null;
  return (
    <ErrorNote
      announce
      message={failureMessage(copy.errors, failure)}
      code={failure.code}
      action={action}
      report={{ href: helpHref(failure.code), label: copy.reportProblem }}
    />
  );
}
