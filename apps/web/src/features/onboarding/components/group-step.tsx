'use client';
import { Button } from '@attendo/ui/components/button';
import { Form } from '../../../lib/forms/form';
import { finishOnboardingAction } from '../server/actions';
import type { OnboardingCopy } from './copy';
import { StepError } from './step-error';
import { useStep } from './use-step';

// ONB-F-004 "Your class group" is optional, and class groups arrive in Stage 4: until then the
// step says so and finishes. The finish sets onboarded_at and opens Home with the one-time
// welcome card (8.2). Back isn't offered: the subjects are saved, and Settings changes them
// (ONB-F-006).

export function GroupStep({ copy }: { copy: OnboardingCopy }) {
  const { pending, failure, run } = useStep(() => undefined);
  return (
    <Form
      className="flex flex-col gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => finishOnboardingAction());
      }}
    >
      <p>{copy.group.text}</p>
      <StepError copy={copy} code={failure} />
      <Button type="submit" className="w-full" loading={pending}>
        {copy.group.finish}
      </Button>
    </Form>
  );
}
