'use client';
import { Button } from '@attendo/ui/components/button';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { useState, type SubmitEvent } from 'react';
import type { Choice } from '../queries';
import { chooseCollegeAction } from '../server/actions';
import { ChoiceList } from './choice-list';
import type { OnboardingCopy } from './copy';
import { StepError } from './step-error';
import { loadSchemas, useStep } from './use-step';

// ONB-F-001 "Your college": active colleges only; the only one there is (NIT Trichy) starts
// picked.

export interface CollegeStepProps {
  copy: OnboardingCopy;
  institutions: readonly Choice[];
  initial: string | null;
  onSaved: () => void;
}

export function CollegeStep({ copy, institutions, initial, onSaved }: CollegeStepProps) {
  const [institutionId, setInstitutionId] = useState(initial);
  const { pending, failure, run } = useStep(onSaved);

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
      return chooseCollegeAction(input);
    });
  }

  return (
    <form className="flex flex-col gap-6" onSubmit={onSubmit}>
      <ChoiceList
        legend={copy.college.legend}
        name="institution"
        items={institutions.map(({ id, name }) => ({ value: id, label: name }))}
        value={institutionId}
        onChange={setInstitutionId}
      />
      <StepError copy={copy} code={failure} />
      <Button type="submit" className="w-full" loading={pending} disabled={institutionId === null}>
        {copy.continue}
      </Button>
    </form>
  );
}
