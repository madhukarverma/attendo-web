'use client';
import { ONBOARDING_STEP_COUNT, type OnboardingStep } from '@attendo/core';
import { ProgressDots } from '@attendo/ui/components/progress-dots';
import { useRouter } from 'next/navigation';
import { lazy, useEffect, useRef, useState, useTransition } from 'react';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import type { OnboardingData } from '../queries';
import { CollegeStep } from './college-step';
import type { OnboardingCopy } from './copy';
import { GroupStep } from './group-step';
import { SemesterStep } from './semester-step';
import { LoadError } from './step-error';
import type { SubjectsStepProps } from './subjects-step';
import { StepHostContext, type StepHost } from './use-step';

// The four onboarding steps (spec 8.2), one screen each under the 4-dot indicator. The step
// comes from what is saved (D4); after each save the page reloads its data from the server and
// shows the next one. Back shows the step before without changing anything until the student
// continues there. Focus moves to the new step's heading, so a screen reader hears it.

// Step 3, the largest, is a chunk of its own (PERF-N-003). The flow asks for it once it is on
// screen, so it is there when step 2 is saved. If it can't load, the step offers to try again.
function loadSubjectsStep() {
  return import('./subjects-step');
}

function preloadSubjectsStep(): void {
  loadSubjectsStep().catch(() => undefined);
}

const SubjectsStep = lazy(() =>
  loadSubjectsStep().then(
    (module) => ({ default: module.SubjectsStep }),
    (error: unknown) => {
      reportLazily(error);
      return { default: SubjectsStepMissing };
    },
  ),
);

function SubjectsStepMissing({ copy }: SubjectsStepProps) {
  return <LoadError copy={copy} code="SYS-900" />;
}

export interface OnboardingFlowProps {
  data: OnboardingData;
  copy: OnboardingCopy;
}

export function OnboardingFlow({ data, copy }: OnboardingFlowProps) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  // Back from a saved step; it lasts while that step is still the saved one.
  const [back, setBack] = useState<{ from: OnboardingStep; to: OnboardingStep } | null>(null);
  const step = back !== null && back.from === data.step ? back.to : data.step;
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);

  useEffect(preloadSubjectsStep, []);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
  }, [step]);

  function saved() {
    startRefresh(() => {
      setBack(null);
      router.refresh();
    });
  }
  // The React Compiler keeps this object stable between renders (PERF-N-010).
  const host: StepHost = {
    refreshing,
    refresh: () => {
      startRefresh(() => {
        router.refresh();
      });
    },
  };
  function goBack(to: OnboardingStep) {
    setBack({ from: data.step, to });
  }

  const { title, lead } = { 1: copy.college, 2: copy.semester, 3: copy.subjects, 4: copy.group }[
    step
  ];

  return (
    <main id="main" className="mx-auto flex max-w-[35rem] flex-col gap-6 px-4 py-12">
      <ProgressDots
        count={ONBOARDING_STEP_COUNT}
        current={step}
        label={copy.progress[step - 1] ?? ''}
      />
      <header className="flex flex-col gap-2">
        <h1 ref={heading} tabIndex={-1} className="font-display text-h1 focus:outline-none">
          {title}
        </h1>
        <p className="text-ink-2">{lead}</p>
      </header>
      <StepHostContext value={host}>
        <div aria-busy={refreshing} className="flex flex-col gap-6">
          {step === 1 && (
            <CollegeStep
              copy={copy}
              institutions={data.institutions}
              initial={data.institutionId}
              onSaved={saved}
            />
          )}
          {step === 2 && data.institutionId !== null && (
            <SemesterStep
              copy={copy}
              institutionId={data.institutionId}
              programmes={data.programmes}
              semesters={data.semesters}
              initialProgramme={data.programmeId}
              initialSemester={data.semester}
              onBack={() => {
                goBack(1);
              }}
              onSaved={saved}
            />
          )}
          {step === 3 &&
            (data.subjects === null ? (
              <LoadError copy={copy} code="SYS-500" />
            ) : (
              <SubjectsStep
                copy={copy}
                userId={data.userId}
                data={data.subjects}
                onBack={() => {
                  goBack(2);
                }}
                onSaved={saved}
              />
            ))}
          {step === 4 && <GroupStep copy={copy} />}
        </div>
      </StepHostContext>
    </main>
  );
}
