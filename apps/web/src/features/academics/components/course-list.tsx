'use client';
import {
  courseDrafts,
  coursesToAdd,
  type CourseGroup,
  type CourseRecord,
  type SubjectDraft,
} from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { SheetFoot } from '@attendo/ui/components/sheet';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { useId, useState, type ReactNode, type RefObject, type SubmitEvent } from 'react';
import { Form } from '../../../lib/forms/form';
import { Loading, type Loaded } from '../../../lib/loading';
import { CourseRow } from '../../onboarding';
import type { SubjectRow } from '../subject-store';
import { usedColors } from '../used-colors';
import type { SubjectsCopy } from './copy';
import { DeviceError } from './device-error';

// "Add from my programme's courses" (8.4): those that the term has no subject of yet, to tick, as
// in onboarding. Which they are, and the subjects they become, are core's coursesToAdd and
// courseDrafts.

export interface CourseListProps {
  copy: SubjectsCopy;
  /** Takes the focus when the list opens. */
  titleRef: RefObject<HTMLHeadingElement | null>;
  term: { id: string; semester: number };
  /** The programme's. */
  courses: readonly CourseRecord[];
  /** The term's subjects on this device, archived ones too. */
  subjects: Loaded<SubjectRow[]>;
  /** The college's minimum attendance, a new subject's target. */
  minAttendancePercent: number;
  pending: boolean;
  /** Why the last save saved nothing. */
  problem: ReactNode;
  onAdd: (drafts: SubjectDraft[]) => void;
  onBack: () => void;
}

export function CourseList(props: CourseListProps) {
  const { copy, titleRef, term, courses, subjects, minAttendancePercent } = props;
  const { pending, problem, onAdd, onBack } = props;
  const [picked, setPicked] = useState<readonly string[]>([]);
  /** How often it was asked to add nothing, since the last tick. */
  const [asked, setAsked] = useState(0);
  const titleId = useId();
  const rows = subjects.state === 'ready' ? subjects.value : [];
  const groups =
    subjects.state === 'ready'
      ? coursesToAdd({
          courses,
          semester: term.semester,
          subjects: rows.map((row) => ({ courseId: row.course_id, code: row.code })),
        })
      : [];

  function titleOf({ semester }: CourseGroup): string {
    if (semester === null) return copy.courses.electives;
    if (semester === term.semester) return copy.courses.thisSemester;
    return copy.courses.semesters[semester - 1] ?? String(semester);
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // Another device may have added one of them meanwhile.
    const courseIds = groups
      .flatMap((group) => group.courses.map((course) => course.courseId))
      .filter((id) => picked.includes(id));
    if (courseIds.length === 0) {
      setAsked(asked + 1);
      return;
    }
    onAdd(
      courseDrafts({
        courses,
        courseIds,
        termId: term.id,
        minAttendancePercent,
        usedColors: usedColors(rows),
      }),
    );
  }

  return (
    <Form aria-labelledby={titleId} noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h3 ref={titleRef} id={titleId} tabIndex={-1} className="text-h3 focus:outline-none">
          {copy.courses.title}
        </h3>
        {rows.some((row) => row.archived_at !== null) && (
          <p className="text-small text-ink-2">{copy.courses.archived}</p>
        )}
      </div>
      {subjects.state === 'failed' && (
        <DeviceError
          copy={copy}
          retry={() => {
            // The note goes, and its button with it.
            titleRef.current?.focus();
            subjects.retry();
          }}
        />
      )}
      {subjects.state === 'loading' && (
        <Loading
          label={copy.loading}
          slowNote={copy.stillLoading}
          className="flex flex-col gap-2"
          testId="courses-skeleton"
        >
          <Skeleton height="4rem" radius="var(--corner-16)" />
          <Skeleton height="4rem" radius="var(--corner-16)" />
          <Skeleton height="4rem" radius="var(--corner-16)" />
        </Loading>
      )}
      {groups.map((group) => (
        <fieldset key={group.semester} className="flex flex-col gap-2">
          <legend className="mb-2 text-small font-semibold">{titleOf(group)}</legend>
          {group.courses.map((course) => (
            <CourseRow
              key={course.courseId}
              course={course}
              checked={picked.includes(course.courseId)}
              onChange={(checked) => {
                const others = picked.filter((id) => id !== course.courseId);
                setPicked(checked ? [...others, course.courseId] : others);
                setAsked(0);
              }}
            />
          ))}
        </fieldset>
      ))}
      {subjects.state === 'ready' && groups.length === 0 && (
        <p className="text-ink-2">{copy.courses.none}</p>
      )}
      <SheetFoot>
        <div className="flex flex-col gap-3">
          {asked > 0 && (
            <p key={asked} role="alert" className="text-small text-bad">
              {copy.form.problems.no_subjects}
            </p>
          )}
          {problem}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onBack} disabled={pending}>
              {copy.courses.back}
            </Button>
            {groups.length > 0 && (
              <Button type="submit" loading={pending}>
                {copy.courses.add}
              </Button>
            )}
          </div>
        </div>
      </SheetFoot>
    </Form>
  );
}
