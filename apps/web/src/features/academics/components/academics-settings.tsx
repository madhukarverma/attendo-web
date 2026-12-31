'use client';
import type { SubjectDraft } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useId, useRef, useState, useTransition } from 'react';
import { fill } from '../../../lib/copy';
import { Loading } from '../../../lib/loading';
import { useAddressParam } from '../../../lib/use-address-param';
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
import { useSemesterMove } from '../hooks/use-semester-move';
import { useRefreshStudent, useStudent } from '../hooks/use-student';
import { useTermSubjects } from '../hooks/use-term-subjects';
import type { AcademicsData } from '../queries';
import type { AcademicsCopy } from './copy';
import { DeviceError } from './device-error';
import { SemesterMove } from './semester-move';
import { SubjectList } from './subject-list';

// Settings › Academics (spec 8.12, ONB-F-006): everything chosen in onboarding can be changed
// here, with the onboarding steps. The college, programme and semester are saved on the server
// (set_academic_context, through the steps' actions), then the page reads them again. A term
// with no subjects yet offers step 3's choices; otherwise its subjects can be added, edited,
// archived and restored. A college only changes to another one (saving the college alone clears
// the programme and term, so the same college isn't saved again); with no programme or term
// saved, the semester step is all the page shows until one is. From the day it is offered, the
// page also moves the student on to the next semester (ACAD-F-002), which Home's card links to
// with `?move=1`.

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
  const offered = useSemesterMove();
  const [asked, ask] = useAddressParam('move');
  // The move just made here: the semester left, by name, and the term that is current since.
  const [moved, setMoved] = useState<{ from: string; to: string } | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);
  // A different college clears the programme and term, so the semester step follows the save.
  const collegeChanged = useRef(false);
  const movedId = useId();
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

  // The student has moved on in another tab, or on another device: this page asks again too.
  const academic = useStudent();
  const termId = academic.state === 'ready' ? academic.value.student.term?.id : undefined;
  const follow = useEffectEvent(() => {
    if (termId !== undefined && termId !== data.term?.id && !refreshing) host.refresh();
  });
  useEffect(() => {
    follow();
  }, [termId]);

  function open(form: Exclude<Editing, null>) {
    // A semester chosen here starts afresh: back in the one before, the move waits to be asked for.
    if (asked !== null) ask(null);
    setEditing(form);
    focusNext.current = 'form-title';
  }

  function close(focus: string) {
    setEditing(null);
    focusNext.current = focus;
  }

  /** Shows what is saved now, with `then` as soon as this page has it. */
  function reload(focus: string, then: () => void) {
    focusNext.current = focus;
    // The other tabs show the new semester too.
    void refreshStudent();
    startRefresh(() => {
      then();
      router.refresh();
    });
  }

  function saved() {
    // Without a term the semester step stays, so its heading takes focus.
    const focus = collegeChanged.current || data.term === null ? 'form-title' : 'context-title';
    collegeChanged.current = false;
    reload(focus, () => {
      setEditing(null);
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
  // The page has the server's own term, and this device's copy may still have the one before.
  const next = offered?.next.id === term.id ? null : (offered?.next ?? null);
  const programme = data.programmes.find((candidate) => candidate.id === data.programmeId);
  const rows = subjects.state === 'ready' ? subjects.value : null;
  // The device has none yet, but the server has some: they arrive with the next pull.
  const waiting = rows !== null && rows.length === 0 && data.serverSubjectCount > 0;
  const choosing = rows !== null && rows.length === 0 && data.serverSubjectCount === 0;

  if (asked !== null && next !== null && data.institution !== null) {
    return (
      <div ref={root} aria-busy={refreshing} className="flex flex-col gap-4">
        <StepHostContext value={host}>
          <SemesterMove
            copy={copy}
            steps={steps}
            userId={data.userId}
            institutionId={data.institution.id}
            from={{ id: term.id, semester: semesterName }}
            next={next}
            subjects={subjectsData}
            onBack={() => {
              ask(null);
              focusNext.current = 'move';
            }}
            onMoved={() => {
              reload('moved-title', () => {
                setMoved({ from: semesterName, to: next.id });
              });
            }}
          />
        </StepHostContext>
      </div>
    );
  }

  return (
    <div ref={root} className="flex flex-col gap-8">
      {moved?.to === term.id && (
        <section aria-labelledby={movedId} className="ui-card flex flex-col gap-2">
          <h2
            id={movedId}
            data-focus="moved-title"
            tabIndex={-1}
            className="text-h3 focus:outline-none"
          >
            {fill(copy.move.doneTitle, { semester: semesterName })}
          </h2>
          <p className="text-ink-2">{fill(copy.move.done, { semester: moved.from })}</p>
        </section>
      )}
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
          {next !== null && (
            <Button
              data-focus="move"
              className="h-auto min-h-12 py-2 whitespace-normal"
              onClick={() => {
                ask('1');
                focusNext.current = 'form-title';
              }}
            >
              {copy.move.action}
            </Button>
          )}
          <Button
            variant="secondary"
            data-focus="change-semester"
            // Its words take two lines on a 320 px screen.
            className="h-auto min-h-12 py-2 whitespace-normal"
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
          <DeviceError
            copy={copy}
            retry={() => {
              // The note goes, and its button with it.
              focusNext.current = 'subjects-title';
              subjects.retry();
            }}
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
            term={term}
            courses={subjectsData.courses}
            minAttendancePercent={subjectsData.minAttendancePercent}
            rows={rows}
          />
        )}
      </section>
    </div>
  );
}
