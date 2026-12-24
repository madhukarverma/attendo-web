import { ErrorNote } from '@attendo/ui/components/error-note';
import { helpHref } from '../../../lib/copy';
import type { OnboardingCopy, ShownCode } from './copy';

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

/** What couldn't load, so has no button of its own: the error, and the way to try again (9.12). */
export function LoadError({ copy, code }: { copy: OnboardingCopy; code: ShownCode }) {
  return (
    <>
      <StepError copy={copy} code={code} />
      <a href="/onboarding" className="ui-button ui-button--secondary">
        {copy.retry}
      </a>
    </>
  );
}
