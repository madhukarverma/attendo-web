'use client';
import type { CourseRecord, SubjectDraft } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTermSubjects } from '../hooks/use-term-subjects';
import type { SubjectsCopy } from './copy';
import { CourseList } from './course-list';
import { SubjectForm } from './subject-form';

export interface NewSubjectProps {
  copy: SubjectsCopy;
  term: { id: string; semester: number };
  /** The programme's. */
  courses: readonly CourseRecord[];
  /** The college's minimum attendance, a new subject's target. */
  minAttendancePercent: number;
  pending: boolean;
  /** Why the last save saved nothing. */
  problem: ReactNode;
  onAdd: (drafts: SubjectDraft[]) => void;
  /** From the form to the list of courses, or back: what was said of a save is no longer true. */
  onTurn: () => void;
  onCancel: () => void;
}

/** "Add a subject" (8.4): its form, or one or more of the programme's courses in its place. */
export function NewSubject(props: NewSubjectProps) {
  const { copy, term, courses, minAttendancePercent, pending, problem } = props;
  const { onAdd, onTurn, onCancel } = props;
  const subjects = useTermSubjects(term.id);
  /** Null until the first turn, so that the sheet decides where the focus starts. */
  const [picking, setPicking] = useState<boolean | null>(null);
  const listTitle = useRef<HTMLHeadingElement>(null);
  const listButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (picking !== null) (picking ? listTitle : listButton).current?.focus();
  }, [picking]);

  function turn(toList: boolean) {
    setPicking(toList);
    onTurn();
  }

  return (
    <>
      {/* Hidden, it keeps what was typed. */}
      <div hidden={picking === true} className="flex flex-col gap-6">
        {courses.length > 0 && (
          <Button
            ref={listButton}
            variant="secondary"
            // Its words take two lines on a 320 px screen.
            className="h-auto min-h-12 py-2 whitespace-normal"
            onClick={() => {
              turn(true);
            }}
          >
            {copy.courses.title}
          </Button>
        )}
        <SubjectForm
          copy={copy.form}
          subject={null}
          rows={subjects.state === 'ready' ? subjects.value : []}
          minAttendancePercent={minAttendancePercent}
          pending={pending}
          problem={problem}
          onSave={(details) => {
            onAdd([{ ...details, termId: term.id, courseId: null }]);
          }}
          onCancel={onCancel}
        />
      </div>
      {picking && (
        <CourseList
          copy={copy}
          titleRef={listTitle}
          term={term}
          courses={courses}
          subjects={subjects}
          minAttendancePercent={minAttendancePercent}
          pending={pending}
          problem={problem}
          onAdd={onAdd}
          onBack={() => {
            turn(false);
          }}
        />
      )}
    </>
  );
}
