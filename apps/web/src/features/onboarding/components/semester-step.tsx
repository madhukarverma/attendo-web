'use client';
import { Button } from '@attendo/ui/components/button';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { useEffect, useState, type SubmitEvent } from 'react';
import { fill } from '../../../lib/copy';
import { Form } from '../../../lib/forms/form';
import type { Choice, SemesterChoice } from '../queries';
import { chooseSemesterAction } from '../server/actions';
import { ChoiceList } from './choice-list';
import type { OnboardingCopy } from './copy';
import { StepError } from './step-error';
import { loadSchemas, preloadSchemas, useStep, type StepResult } from './use-step';

// ONB-F-002 "Your programme and semester": the college's programmes (the only one, MCA, starts
// picked), then the semesters with a published term. The student picks their semester; the
// term is the one whose dates contain today, or else the next one (worked out on the server).
// Settings › Academics shows the same step with its own save and labels (ONB-F-006).

export interface SemesterStepProps {
  copy: OnboardingCopy;
  institutionId: string;
  programmes: readonly Choice[];
  semesters: Readonly<Record<string, readonly SemesterChoice[]>>;
  initialProgramme: string | null;
  initialSemester: number | null;
  /** Shows a way back; Settings leaves it out when there is nowhere to go back to. */
  onBack?: () => void;
  onSaved: () => void;
  /** Saves the college, programme and term together; onboarding's action by default. */
  save?: (input: {
    institutionId: string;
    programmeId: string;
    termId: string;
  }) => Promise<StepResult>;
  submitLabel?: string;
  backLabel?: string;
}

export function SemesterStep(props: SemesterStepProps) {
  const { copy, institutionId, programmes, semesters, onBack, onSaved } = props;
  const save = props.save ?? chooseSemesterAction;
  const [pickedProgramme, setPickedProgramme] = useState(props.initialProgramme);
  const [pickedSemester, setSemester] = useState(props.initialSemester);
  const { pending, failure, run } = useStep(onSaved);
  useEffect(preloadSchemas, []);
  // As in step 1: a programme withdrawn since it was picked counts as no pick, and the only
  // programme there is counts as picked, with no semester picked under it yet. A withdrawn term
  // has no option, so nothing is chosen.
  const programmeId = programmes.some((programme) => programme.id === pickedProgramme)
    ? pickedProgramme
    : programmes.length === 1
      ? (programmes[0]?.id ?? null)
      : null;
  const semester = programmeId === pickedProgramme ? pickedSemester : null;
  const options = programmeId === null ? [] : (semesters[programmeId] ?? []);
  const chosen = options.find((option) => option.semester === semester) ?? null;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (programmeId === null || chosen === null) return;
    run(async () => {
      const input = { institutionId, programmeId, termId: chosen.termId };
      const { semesterSchema } = await loadSchemas();
      if (!semesterSchema.safeParse(input).success) return { ok: false, code: 'SYS-900' };
      return save(input);
    });
  }

  const back = onBack !== undefined && (
    <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
      {props.backLabel ?? copy.back}
    </Button>
  );
  const nothing = programmes.length === 0 || (programmeId !== null && options.length === 0);

  return (
    <Form className="flex flex-col gap-6" onSubmit={onSubmit}>
      {programmes.length > 1 && (
        <ChoiceList
          legend={copy.semester.programme}
          name="programme"
          items={programmes.map(({ id, name }) => ({ value: id, label: name }))}
          value={programmeId}
          onChange={(value) => {
            setPickedProgramme(value);
            setSemester(null);
          }}
        />
      )}
      {programmes.length === 1 && programmes[0] !== undefined && (
        <p>{fill(copy.semester.programmeNamed, { name: programmes[0].name })}</p>
      )}
      {nothing ? (
        <EmptyState
          headingLevel={2}
          title={copy.semester.emptyTitle}
          text={copy.semester.emptyText}
        />
      ) : (
        programmeId !== null && (
          <ChoiceList
            legend={copy.semester.semester}
            name="semester"
            items={options.map((option) => ({
              value: String(option.semester),
              label: copy.semester.names[option.semester - 1] ?? String(option.semester),
              hint: option.termName,
            }))}
            value={semester === null ? null : String(semester)}
            onChange={(value) => {
              setSemester(Number(value));
            }}
          />
        )
      )}
      <StepError copy={copy} code={failure} />
      <div
        className={`flex flex-col-reverse gap-2 sm:flex-row ${back === false ? 'sm:justify-end' : 'sm:justify-between'}`}
      >
        {back}
        <Button type="submit" loading={pending} disabled={chosen === null}>
          {props.submitLabel ?? copy.continue}
        </Button>
      </div>
    </Form>
  );
}
