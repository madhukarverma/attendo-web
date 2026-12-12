import { ErrorNote } from '@attendo/ui/components/error-note';
import { helpHref, type OnboardingCopy, type ShownCode } from './copy';

/** A failed step: "{message} ({CODE})" above its button, announced, with the help link (9.6). */
export function StepError({ copy, code }: { copy: OnboardingCopy; code: ShownCode | null }) {
  if (code === null) return null;
  return (
    <ErrorNote
      announce
      message={copy.errors[code]}
      code={code}
      report={{ href: helpHref(code), label: copy.reportProblem }}
    />
  );
}
