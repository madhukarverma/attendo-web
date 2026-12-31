'use client';
import type { SubjectDraft } from '@attendo/core';
import { fill } from '../../../lib/copy';
import {
  SubjectsStep,
  type OnboardingCopy,
  type StepResult,
  type SubjectsData,
  type Term,
} from '../../onboarding';
import type { AcademicsCopy } from './copy';

// The move to the next semester (ACAD-F-002): onboarding's step 3 with the new semester's courses.
// The class group's step comes with the groups (Stage 4).

export interface SemesterMoveProps {
  copy: AcademicsCopy;
  /** The onboarding steps' words. */
  steps: OnboardingCopy;
  userId: string;
  institutionId: string;
  /** The term to leave, by its semester's name. */
  from: { id: string; semester: string };
  next: Term;
  /** The programme's courses and elective slots. */
  subjects: SubjectsData;
  onBack: () => void;
  onMoved: () => void;
}

export function SemesterMove({
  copy,
  steps,
  userId,
  institutionId,
  from,
  next,
  subjects,
  onBack,
  onMoved,
}: SemesterMoveProps) {
  const semester = steps.semester.names[next.semesterNumber - 1] ?? next.name;

  async function move(drafts: SubjectDraft[]): Promise<StepResult> {
    const { moveSemester } = await import('../semester-move-store');
    return moveSemester(userId, { institutionId, from: from.id, next }, drafts);
  }

  return (
    <>
      <h2 data-focus="form-title" tabIndex={-1} className="text-h2 focus:outline-none">
        {fill(copy.move.title, { semester })}
      </h2>
      <p className="text-ink-2">{fill(copy.move.lead, { semester: from.semester })}</p>
      <SubjectsStep
        copy={steps}
        userId={userId}
        data={{ ...subjects, termId: next.id, semester: next.semesterNumber }}
        save={move}
        submitLabel={fill(copy.move.title, { semester })}
        onBack={onBack}
        backLabel={copy.context.cancel}
        onSaved={onMoved}
      />
    </>
  );
}
