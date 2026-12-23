'use client';
import { Button } from '@attendo/ui/components/button';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { useEffect, useState, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import type { Choice } from '../queries';
import { chooseCollegeAction } from '../server/actions';
import { ChoiceList } from './choice-list';
import type { OnboardingCopy } from './copy';
import { StepError } from './step-error';
import { loadSchemas, preloadSchemas, useStep, type StepResult } from './use-step';

// ONB-F-001 "Your college": active colleges only; the only one there is (NIT Trichy) starts
// picked. Settings › Academics shows the same step with its own save, labels and a way back
// (ONB-F-006).

export interface CollegeStepProps {
  copy: OnboardingCopy;
  institutions: readonly Choice[];
  initial: string | null;
  onSaved: () => void;
  /** Saves the checked choice; onboarding's action by default. */
  save?: (input: { institutionId: string }) => Promise<StepResult>;
  submitLabel?: string;
  /** Shows a way back (Settings' Cancel). */
  onBack?: () => void;
  backLabel?: string;
}

export function CollegeStep(props: CollegeStepProps) {
  const { copy, institutions, initial, onSaved, onBack } = props;
  const save = props.save ?? chooseCollegeAction;
  const [picked, setPicked] = useState(initial);
  const { pending, failure, run } = useStep(onSaved);
  useEffect(preloadSchemas, []);
  // A college withdrawn since it was picked (the lists reload after SYS-900) counts as no pick;
  // the only college there is counts as picked.
  const institutionId = institutions.some((institution) => institution.id === picked)
    ? picked
    : institutions.length === 1
      ? (institutions[0]?.id ?? null)
      : null;

  if (institutions.length === 0) {
    return (
      <EmptyState headingLevel={2} title={copy.college.emptyTitle} text={copy.college.emptyText} />
    );
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (institutionId === null) return;
    run(async () => {
      const input = { institutionId };
      const { collegeSchema } = await loadSchemas();
      if (!collegeSchema.safeParse(input).success) return { ok: false, code: 'SYS-900' };
      return save(input);
    });
  }

  return (
    <Form className="flex flex-col gap-6" onSubmit={onSubmit}>
      <ChoiceList
        legend={copy.college.legend}
        name="institution"
        items={institutions.map(({ id, name }) => ({ value: id, label: name }))}
        value={institutionId}
        onChange={setPicked}
      />
      <StepError copy={copy} code={failure} />
      {onBack === undefined ? (
        <Button
          type="submit"
          className="w-full"
          loading={pending}
          disabled={institutionId === null}
        >
          {props.submitLabel ?? copy.continue}
        </Button>
      ) : (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
            {props.backLabel ?? copy.back}
          </Button>
          <Button type="submit" loading={pending} disabled={institutionId === null}>
            {props.submitLabel ?? copy.continue}
          </Button>
        </div>
      )}
    </Form>
  );
}
