'use client';
import { dayPlan, localTime, nextClass, type DayPlan } from '@attendo/core';
import { fill } from '../../../lib/copy';
import { formatTime } from '../../../lib/dates';
import { subjectColor } from '../../../lib/subject-color';
import { useCollegeTime } from '../../../lib/use-today';
import { useStudent } from '../../academics';
import type { TimetableClass } from '../../timetable';
import { useStudentDays } from '../hooks/use-student-days';
import type { NextClassCopy } from './copy';
import { HomeCard } from './home-card';
import { noClassesText } from './no-classes';

// Home's "Next class" (spec 5.4, 8.3, HOME-F-002): the class that is on, or the day's next one, by
// the college's clock, which moves on with the page open; else why there is none.

/** "Now: DSA, B201, until 11:00 AM", or "Next: OS at 2:00 PM in A105". */
function ClassLine({
  copy,
  slot,
  running,
}: {
  copy: NextClassCopy;
  slot: TimetableClass;
  running: boolean;
}) {
  const { subject, room, startsAt, endsAt } = slot;
  const [withRoom, without] = running ? [copy.now, copy.nowNoRoom] : [copy.next, copy.nextNoRoom];
  return (
    <p className="flex items-baseline gap-2 font-semibold">
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ background: subjectColor(subject.colorIndex) }}
        aria-hidden
      />
      <span className="min-w-0">
        {fill(room === null ? without : withRoom, {
          name: subject.shortName,
          room: room ?? '',
          start: formatTime(startsAt),
          end: formatTime(endsAt),
        })}
      </span>
    </p>
  );
}

/** What is next, or why nothing is. Without a college there is no timetable either. */
function Next({ copy, plan }: { copy: NextClassCopy; plan: DayPlan<TimetableClass> | null }) {
  const academic = useStudent();
  const { college = null } = academic.state === 'ready' ? academic.value : {};
  const now = useCollegeTime(college?.timezone ?? null, localTime);
  if (plan === null || now === null) return <p>{copy.empty.text}</p>;
  if (plan.noClasses !== null) {
    return <p>{noClassesText(plan.noClasses, copy.noClasses) ?? copy.empty.text}</p>;
  }
  const next = nextClass(plan.classes, now);
  if (next === null) return <p>{copy.over}</p>;
  return <ClassLine copy={copy} slot={next.slot} running={next.running} />;
}

export function NextClass({ copy }: { copy: NextClassCopy }) {
  const calendar = useStudentDays();
  const known = calendar.state === 'ready' ? calendar.value : null;
  const plan = known && dayPlan(known.today, known.days);
  const empty = plan === null || plan.noClasses?.why === 'noTimetable';
  return (
    <HomeCard
      copy={copy}
      days={calendar}
      href="/app/timetable"
      action={empty ? copy.empty.action : copy.open}
      testId="next-class-skeleton"
    >
      <Next copy={copy} plan={plan} />
    </HomeCard>
  );
}
