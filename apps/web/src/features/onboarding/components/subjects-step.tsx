'use client';
import {
  buildSubjectDrafts,
  SUBJECT_CODE_MAX_LENGTH,
  SUBJECT_NAME_MAX_LENGTH,
  subjectChoices,
  type SubjectChoices,
  type SubjectDraft,
  type SubjectError,
  type SubjectType,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SegmentedControl } from '@attendo/ui/components/segmented-control';
import { TextField } from '@attendo/ui/components/text-field';
import { useEffect, useId, useRef, useState, useSyncExternalStore, type SubmitEvent } from 'react';
import { fill } from '../../../lib/copy';
import { Form } from '../../../lib/forms/form';
import type { SubjectsData } from '../queries';
import { ChoiceList } from './choice-list';
import type { OnboardingCopy } from './copy';
import { StepError } from './step-error';
import { useStep, type StepResult } from './use-step';

// ONB-F-003 "Your subjects": every course of the semester starts ticked except project work;
// each elective slot has a picker with "Not decided yet"; "Add another subject" takes a name, a
// code and a type. The rules (core's subjectChoices and buildSubjectDrafts) give each subject
// the college's minimum target and the course's hours and credits. Ticks not saved yet stay in
// sessionStorage, so a reload keeps them (D4). Saving writes through the sync engine
// (subject-store.ts, its own chunk) and waits for the push. Settings › Academics shows the same
// step for a term with no subjects yet, with its own save and labels (ONB-F-006).

interface CustomSubject {
  /** For the list only (React keys); never saved. */
  key: string;
  name: string;
  code: string;
  type: SubjectType;
}

interface Selection {
  courseIds: string[];
  electives: Record<string, string | null>;
  custom: CustomSubject[];
}

export interface SubjectsStepProps {
  copy: OnboardingCopy;
  userId: string;
  data: SubjectsData;
  /** Shows a way back; Settings leaves it out. */
  onBack?: () => void;
  onSaved: () => void;
  /** Saves the subjects; onboarding's save, which waits for the push, by default. */
  save?: (drafts: SubjectDraft[]) => Promise<StepResult>;
  submitLabel?: string;
  backLabel?: string;
}

function emptyDraft(): CustomSubject {
  return { key: crypto.randomUUID(), name: '', code: '', type: 'theory' };
}

function storageKey(termId: string): string {
  return `attendo-onboarding-subjects:${termId}`;
}

function restore(termId: string): unknown {
  try {
    const saved = window.sessionStorage.getItem(storageKey(termId));
    return saved === null ? null : JSON.parse(saved);
  } catch {
    return null;
  }
}

const TYPES: readonly string[] = ['theory', 'lab', 'other'];

function isCustom(value: unknown): value is CustomSubject {
  if (typeof value !== 'object' || value === null) return false;
  const { key, name, code, type } = value as Record<string, unknown>;
  return (
    typeof key === 'string' &&
    typeof name === 'string' &&
    typeof code === 'string' &&
    typeof type === 'string' &&
    TYPES.includes(type)
  );
}

/**
 * The ticks saved before a reload, kept only where they still fit the pack: a course or an
 * elective option withdrawn since then is dropped, so the student isn't stuck on a choice that
 * can never save.
 */
function fit(saved: unknown, choices: SubjectChoices): Selection | null {
  if (typeof saved !== 'object' || saved === null) return null;
  const { courseIds, electives, custom } = saved as Record<string, unknown>;
  const known = new Set(choices.courses.map((course) => course.courseId));
  const options = new Map(
    choices.electiveSlots.map((slot) => [
      slot.slotId,
      new Set(slot.options.map((option) => option.courseId)),
    ]),
  );
  const pickedElectives = typeof electives === 'object' && electives !== null ? electives : {};
  return {
    courseIds: Array.isArray(courseIds)
      ? courseIds.filter((id): id is string => typeof id === 'string' && known.has(id))
      : [],
    electives: Object.fromEntries(
      Object.entries(pickedElectives as Record<string, unknown>).filter(
        (entry): entry is [string, string | null] => {
          const [slotId, id] = entry;
          const slot = options.get(slotId);
          return slot !== undefined && (id === null || (typeof id === 'string' && slot.has(id)));
        },
      ),
    ),
    custom: Array.isArray(custom) ? custom.filter(isCustom) : [],
  };
}

function remember(termId: string, selection: Selection | null): void {
  try {
    if (selection === null) window.sessionStorage.removeItem(storageKey(termId));
    else window.sessionStorage.setItem(storageKey(termId), JSON.stringify(selection));
  } catch {
    // Storage full or blocked: the ticks only last until a reload.
  }
}

const noSubscribe = () => () => undefined;

/**
 * The server renders the fresh ticks; once hydrated, the form starts again from the ticks
 * saved before a reload, if any (a new key mounts it anew).
 */
export function SubjectsStep(props: SubjectsStepProps) {
  const { termId, semester, courses, electiveSlots } = props.data;
  const hydrated = useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  );
  const choices = subjectChoices({ courses, electiveSlots, semester });
  const fresh: Selection = {
    courseIds: choices.courses.filter((course) => course.checked).map((course) => course.courseId),
    electives: {},
    custom: [],
  };
  return (
    <SubjectsForm
      key={hydrated ? 'device' : 'server'}
      {...props}
      choices={choices}
      initial={hydrated ? (fit(restore(termId), choices) ?? fresh) : fresh}
      persist={hydrated}
    />
  );
}

interface SubjectsFormProps extends SubjectsStepProps {
  choices: SubjectChoices;
  initial: Selection;
  /** Off until hydrated, so the server's fresh ticks never overwrite the saved ones. */
  persist: boolean;
}

function SubjectsForm({
  copy,
  userId,
  data,
  onBack,
  onSaved,
  save,
  submitLabel,
  backLabel,
  choices,
  initial,
  persist,
}: SubjectsFormProps) {
  const { termId, semester, courses, electiveSlots, minAttendancePercent } = data;
  const [selection, setSelection] = useState<Selection>(initial);
  const [errors, setErrors] = useState<SubjectError[]>([]);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<CustomSubject>(emptyDraft);
  const { pending, failure, run } = useStep(() => {
    remember(termId, null);
    onSaved();
  });

  useEffect(() => {
    if (persist) remember(termId, selection);
  }, [persist, termId, selection]);

  // Focus never falls to the page when the control that had it goes away: opening the form
  // focuses the name, adding returns to "Add another subject", removing goes to the list's
  // heading (or the add control once the list is empty).
  const form = useRef<HTMLFormElement>(null);
  const focusNext = useRef<'name' | 'add-open' | 'added' | null>(null);
  useEffect(() => {
    if (focusNext.current === null) return;
    form.current?.querySelector<HTMLElement>(`[data-focus="${focusNext.current}"]`)?.focus();
    focusNext.current = null;
  });
  const problemsId = useId();

  function toggleCourse(courseId: string, checked: boolean) {
    setSelection((current) => ({
      ...current,
      courseIds: checked
        ? [...current.courseIds, courseId]
        : current.courseIds.filter((id) => id !== courseId),
    }));
  }

  function addCustom() {
    if (draft.name.trim() === '') {
      setErrors([{ path: 'draft.name', problem: 'required' }]);
      focusNext.current = 'name';
      return;
    }
    setSelection((current) => ({ ...current, custom: [...current.custom, draft] }));
    setDraft(emptyDraft());
    setErrors([]);
    setAdding(false);
    focusNext.current = 'add-open';
  }

  function removeCustom(index: number) {
    setSelection((current) => ({
      ...current,
      custom: current.custom.filter((_, at) => at !== index),
    }));
    if (selection.custom.length > 1) focusNext.current = 'added';
    else focusNext.current = adding ? 'name' : 'add-open';
  }

  const nameProblem = errors.some((error) => error.path === 'draft.name');

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const built = buildSubjectDrafts({
      courses,
      electiveSlots,
      semester,
      termId,
      minAttendancePercent,
      selection: {
        courseIds: selection.courseIds,
        electiveChoices: selection.electives,
        custom: selection.custom,
      },
    });
    if (!built.ok) {
      setErrors(built.errors);
      return;
    }
    setErrors([]);
    run(async () => {
      if (save) return save(built.drafts);
      const { saveSubjects } = await import('../subject-store');
      return saveSubjects(userId, termId, built.drafts);
    });
  }

  const problems = [...new Set(errors.map((error) => copy.subjects.problems[error.problem]))];

  return (
    <Form ref={form} className="flex flex-col gap-6" onSubmit={onSubmit} noValidate>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-small font-semibold">{copy.subjects.courses}</legend>
        {choices.courses.length === 0 && <p className="text-ink-2">{copy.subjects.noCourses}</p>}
        {choices.courses.map((course) => (
          <label
            key={course.courseId}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded-16 border border-line px-4 py-2"
          >
            <input
              type="checkbox"
              checked={selection.courseIds.includes(course.courseId)}
              onChange={(event) => {
                toggleCourse(course.courseId, event.currentTarget.checked);
              }}
              className="size-6 shrink-0 cursor-pointer accent-ink"
            />
            <span>
              {course.code} {course.name}
              <span className="block text-small text-ink-2">{course.shortName}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {choices.electiveSlots.map((slot) => (
        <ChoiceList
          key={slot.slotId}
          legend={fill(copy.subjects.electiveLegend, { slot: slot.name })}
          name={`elective-${slot.slotId}`}
          items={[
            ...slot.options.map((option) => ({
              value: option.courseId,
              label: `${option.code} ${option.name}`,
              hint: option.shortName,
            })),
            { value: '', label: copy.subjects.notDecided },
          ]}
          value={
            slot.slotId in selection.electives ? (selection.electives[slot.slotId] ?? '') : null
          }
          onChange={(value) => {
            setSelection((current) => ({
              ...current,
              electives: { ...current.electives, [slot.slotId]: value === '' ? null : value },
            }));
          }}
        />
      ))}

      {selection.custom.length > 0 && (
        <section className="flex flex-col gap-2" aria-label={copy.subjects.added}>
          <h2 data-focus="added" tabIndex={-1} className="text-small font-semibold">
            {copy.subjects.added}
          </h2>
          <ul className="flex flex-col gap-2">
            {selection.custom.map((subject, index) => (
              <li
                key={subject.key}
                className="flex min-h-12 items-center justify-between gap-3 rounded-16 border border-line px-4 py-2"
              >
                <span>
                  {subject.code !== '' && (
                    <span className="font-mono text-small">{subject.code} </span>
                  )}
                  {subject.name}{' '}
                  <span className="text-small text-ink-2">{copy.subjects.types[subject.type]}</span>
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    removeCustom(index);
                  }}
                  aria-label={fill(copy.subjects.removeNamed, { name: subject.name })}
                >
                  {copy.subjects.remove}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {adding ? (
        <fieldset className="flex flex-col gap-4">
          <legend className="mb-2 text-small font-semibold">{copy.subjects.addTitle}</legend>
          <TextField
            label={copy.subjects.name}
            data-focus="name"
            aria-describedby={nameProblem ? problemsId : undefined}
            value={draft.name}
            maxLength={SUBJECT_NAME_MAX_LENGTH}
            onChange={(event) => {
              setDraft({ ...draft, name: event.currentTarget.value });
            }}
          />
          <TextField
            label={copy.subjects.code}
            value={draft.code}
            maxLength={SUBJECT_CODE_MAX_LENGTH}
            onChange={(event) => {
              setDraft({ ...draft, code: event.currentTarget.value });
            }}
          />
          <SegmentedControl
            label={copy.subjects.type}
            segments={[
              { value: 'theory', label: copy.subjects.types.theory },
              { value: 'lab', label: copy.subjects.types.lab },
              { value: 'other', label: copy.subjects.types.other },
            ]}
            value={draft.type}
            onChange={(type) => {
              setDraft({ ...draft, type });
            }}
          />
          <Button type="button" variant="secondary" onClick={addCustom}>
            {copy.subjects.add}
          </Button>
        </fieldset>
      ) : (
        <Button
          type="button"
          variant="secondary"
          data-focus="add-open"
          onClick={() => {
            setAdding(true);
            focusNext.current = 'name';
          }}
        >
          {copy.subjects.addOpen}
        </Button>
      )}

      {problems.length > 0 && (
        <ul id={problemsId} role="alert" className="flex flex-col gap-1 text-small text-bad">
          {problems.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}
      <StepError copy={copy} code={failure} />
      <div
        className={`flex flex-col-reverse gap-2 sm:flex-row ${onBack === undefined ? 'sm:justify-end' : 'sm:justify-between'}`}
      >
        {onBack !== undefined && (
          <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
            {backLabel ?? copy.back}
          </Button>
        )}
        <Button type="submit" loading={pending}>
          {submitLabel ?? copy.continue}
        </Button>
      </div>
    </Form>
  );
}
