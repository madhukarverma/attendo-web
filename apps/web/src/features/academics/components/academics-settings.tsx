'use client';
import type { SubjectDraft } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { ErrorNote } from '@attendo/ui/components/error-note';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { helpHref } from '../../../lib/copy';
import { Loading } from '../../../lib/loading';
import {
  changeCollegeAction,
  changeSemesterAction,
  CollegeStep,
  SemesterStep,
  StepHostContext,
  SubjectsStep,
  type OnboardingCopy,
  type StepHost,
  type StepResult,
} from '../../onboarding';
import { useRefreshStudent } from '../hooks/use-student';
import { useTermSubjects } from '../hooks/use-term-subjects';
import type { AcademicsData } from '../queries';
import type { AcademicsCopy } from './copy';
import { SubjectList } from './subject-list';

// Settings › Academics (spec 8.12, ONB-F-006): everything chosen in onboarding can be changed
// here, with the onboarding steps. The college, programme and semester are saved on the server
// (set_academic_context, through the steps' actions), then the page reads them again. A term
// with no subjects yet offers step 3's choices; otherwise its subjects can be added, edited,
// archived and restored. A college only changes to another one (saving the college alone clears
// the programme and term, so the same college isn't saved again); with no programme or term
// saved, the semester step is all the page shows until one is.

export interface AcademicsSettingsProps {
  data: AcademicsData;
  copy: AcademicsCopy;
  /** The onboarding steps' words. */
  steps: OnboardingCopy;
}

type Editing = 'college' | 'semester' | null;

export function AcademicsSettings({ data, copy, steps }: AcademicsSettingsProps) {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [editing, setEditing] = useState<Editing>(null);
  const subjects = useTermSubjects(data.term?.id ?? null);
  const refreshStudent = useRefreshStudent();
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  // A different college clears the programme and term, so the semester step follows the save.
  const collegeChanged = useRef(false);
  const contextId = useId();
  const subjectsId = useId();

  // Focus moves once the page has its new data: not while a save's reload is still on its way.
  useEffect(() => {
    const target = focusNext.current;
    if (target === null || refreshing) return;
    const element = root.current?.querySelector<HTMLElement>(`[data-focus="${target}"]`);
    if (element) {
      element.focus();
      focusNext.current = null;
    }
  });

  // The React Compiler keeps this object stable between renders (PERF-N-010).
  const host: StepHost = {
    refreshing,
    refresh: () => {
      startRefresh(() => {
        router.refresh();
      });
    },
  };

  function open(form: Exclude<Editing, null>) {
    setEditing(form);
    focusNext.current = 'form-title';
  }

  function close(focus: string) {
    setEditing(null);
    focusNext.current = focus;
  }

  function saved() {
    // Without a term the semester step stays, so its heading takes focus.
    focusNext.current =
      collegeChanged.current || data.term === null ? 'form-title' : 'context-title';
    collegeChanged.current = false;
    // The other tabs show the new semester too.
    refreshStudent();
    startRefresh(() => {
      setEditing(null);
      router.refresh();
    });
  }

  async function saveCollege(input: { institutionId: string }): Promise<StepResult> {
    if (input.institutionId === data.institution?.id) return { ok: true };
    const result = await changeCollegeAction(input);
    if (result.ok) collegeChanged.current = true;
    return result;
  }

  async function savePicked(drafts: SubjectDraft[]): Promise<StepResult> {
    const { addSubjects } = await import('../subject-store');
    await addSubjects(data.userId, drafts);
    focusNext.current = 'subjects-title';
    return { ok: true };
  }

  const form: Editing =
    editing ?? (data.institution === null ? 'college' : data.term === null ? 'semester' : null);
  const manyColleges = data.institutions.length > 1;

  if (form !== null) {
    const required = editing === null;
    const title = form === 'college' ? steps.college.title : steps.semester.title;
    const lead = form === 'college' ? steps.college.lead : steps.semester.lead;
    return (
      <div ref={root} className="flex flex-col gap-4">
        <h2 data-focus="form-title" tabIndex={-1} className="text-h2 focus:outline-none">
          {title}
        </h2>
        <p className="text-ink-2">{lead}</p>
        <StepHostContext value={host}>
          <div aria-busy={refreshing} className="flex flex-col gap-6">
            {form === 'college' ? (
              <CollegeStep
                copy={steps}
                institutions={data.institutions}
                initial={data.institution?.id ?? null}
                save={saveCollege}
                submitLabel={copy.context.save}
                onBack={
                  data.institution === null
                    ? undefined
                    : () => {
                        // Without a term, closing shows the semester step again.
                        close(data.term === null ? 'form-title' : 'change-college');
                      }
                }
                backLabel={copy.context.cancel}
                onSaved={saved}
              />
            ) : (
              data.institution !== null && (
                <SemesterStep
                  copy={steps}
                  institutionId={data.institution.id}
                  programmes={data.programmes}
                  semesters={data.semesters}
                  initialProgramme={data.programmeId}
                  initialSemester={data.term?.semester ?? null}
                  save={changeSemesterAction}
                  submitLabel={copy.context.save}
                  onBack={
                    !required
                      ? () => {
                          close('change-semester');
                        }
                      : manyColleges
                        ? () => {
                            open('college');
                          }
                        : undefined
                  }
                  backLabel={required ? copy.context.changeCollege : copy.context.cancel}
                  onSaved={saved}
                />
              )
            )}
          </div>
        </StepHostContext>
      </div>
    );
  }

  // Here the college and term are saved (form is null only then).
  const term = data.term;
  const subjectsData = data.subjects;
  if (term === null || subjectsData === null) return null;
  const semesterName = steps.semester.names[term.semester - 1] ?? String(term.semester);
  const programme = data.programmes.find((candidate) => candidate.id === data.programmeId);
  const rows = subjects.state === 'ready' ? subjects.value : null;
  // The device has none yet, but the server has some: they arrive with the next pull.
  const waiting = rows !== null && rows.length === 0 && data.serverSubjectCount > 0;
  const choosing = rows !== null && rows.length === 0 && data.serverSubjectCount === 0;

  return (
    <div ref={root} className="flex flex-col gap-8">
      <section aria-labelledby={contextId} className="ui-card flex flex-col gap-4">
        <h2
          id={contextId}
          data-focus="context-title"
          tabIndex={-1}
          className="text-h3 focus:outline-none"
        >
          {copy.context.title}
        </h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
          <dt className="text-ink-2">{copy.context.college}</dt>
          <dd>{data.institution?.name}</dd>
          <dt className="text-ink-2">{copy.context.programme}</dt>
          <dd>{programme?.name}</dd>
          <dt className="text-ink-2">{copy.context.semester}</dt>
          <dd>
            {semesterName}
            <span className="block text-small text-ink-2">{term.name}</span>
          </dd>
        </dl>
        <p className="text-small text-ink-2">{copy.context.note}</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            data-focus="change-semester"
            // Its words take two lines on a 320 px screen.
            className="h-auto min-h-12 whitespace-normal"
            onClick={() => {
              open('semester');
            }}
          >
            {copy.context.change}
          </Button>
          {manyColleges && (
            <Button
              variant="ghost"
              data-focus="change-college"
              onClick={() => {
                open('college');
              }}
            >
              {copy.context.changeCollege}
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby={subjectsId} className="flex flex-col gap-4">
        <h2
          id={subjectsId}
          data-focus="subjects-title"
          tabIndex={-1}
          className="text-h3 focus:outline-none"
        >
          {choosing ? copy.pick.title : copy.subjects.title}
        </h2>
        {subjects.state === 'failed' && (
          <ErrorNote
            announce
            message={copy.failed}
            code="SYS-900"
            report={{ href: helpHref('SYS-900'), label: copy.reportProblem }}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  // The note goes, and this button with it.
                  focusNext.current = 'subjects-title';
                  subjects.retry();
                }}
              >
                {steps.retry}
              </Button>
            }
          />
        )}
        {(subjects.state === 'loading' || waiting) && (
          <Loading
            label={copy.loading}
            slowNote={copy.stillLoading}
            className="flex flex-col gap-2"
            testId="subjects-skeleton"
          >
            <Skeleton height="3rem" radius="var(--corner-16)" />
            <Skeleton height="3rem" radius="var(--corner-16)" />
            <Skeleton height="3rem" radius="var(--corner-16)" />
          </Loading>
        )}
        {choosing && (
          <>
            <p className="text-ink-2">{copy.pick.lead}</p>
            <SubjectsStep
              copy={steps}
              userId={data.userId}
              data={subjectsData}
              save={savePicked}
              submitLabel={copy.pick.save}
              onSaved={() => undefined}
            />
          </>
        )}
        {rows !== null && rows.length > 0 && (
          <SubjectList
            copy={copy}
            semesterName={semesterName}
            userId={data.userId}
            termId={term.id}
            minAttendancePercent={subjectsData.minAttendancePercent}
            rows={rows}
          />
        )}
      </section>
    </div>
  );
}
