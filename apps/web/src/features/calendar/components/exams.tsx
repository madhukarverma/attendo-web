'use client';
import { upcomingExams, type IsoDate, type UpcomingEvent } from '@attendo/core';
import { DayChip } from '@attendo/ui/components/day-kind';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import type { StudentEvent } from '../college-events';
import { useStudentDays } from '../hooks/use-student-days';
import type { ExamsCopy } from './copy';
import { HomeCard } from './home-card';

// Home's "Exams" (spec 8.3, HOME-F-002): the exams and deadlines of the next 14 days, the college's
// and the student's own, those that already run included (Stage 3 clarification f).

function whenText({ event, inDays }: UpcomingEvent<StudentEvent>, today: IsoDate, copy: ExamsCopy) {
  if (inDays > 1) return fill(copy.inDays, { count: String(inDays) });
  if (inDays === 1) return copy.tomorrow;
  return event.startsOn < today ? copy.running : copy.today;
}

function Exam({
  copy,
  exam,
  today,
}: {
  copy: ExamsCopy;
  exam: UpcomingEvent<StudentEvent>;
  today: IsoDate;
}) {
  const { kind, title, startsOn, endsOn } = exam.event;
  const start = formatDay(startsOn);
  return (
    <li className="flex flex-col items-start gap-1">
      <p className="flex flex-wrap items-center gap-2">
        <DayChip tint={kind}>{copy.kinds[kind]}</DayChip>
        <span className="text-small font-semibold">{whenText(exam, today, copy)}</span>
      </p>
      <p className="font-semibold">{title}</p>
      <p className="text-small text-ink-2">
        {startsOn === endsOn ? start : fill(copy.days, { start, end: formatDay(endsOn) })}
      </p>
    </li>
  );
}

export function Exams({ copy }: { copy: ExamsCopy }) {
  const calendar = useStudentDays();
  const known = calendar.state === 'ready' ? calendar.value : null;
  const exams = known === null ? [] : upcomingExams(known.days.events, known.today);
  return (
    <HomeCard copy={copy} days={calendar} href="/app/calendar" testId="exams-skeleton">
      {known === null || exams.length === 0 ? (
        <p>{copy.none}</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {exams.map((exam) => (
            <Exam key={exam.event.id} copy={copy} exam={exam} today={known.today} />
          ))}
        </ul>
      )}
    </HomeCard>
  );
}
