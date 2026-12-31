'use client';
import { isoWeekday } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { WeekGrid } from '@attendo/ui/components/week-grid';
import { useRef, useState, type ReactNode } from 'react';
import { DeviceError } from '../../../lib/device-error';
import { SheetNotes } from '../../../lib/form-sheet/sheet-notes';
import { useFormSheet } from '../../../lib/form-sheet/use-form-sheet';
import { Loading } from '../../../lib/loading';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useToday } from '../../../lib/use-today';
import { NoSubjects, useStudent } from '../../academics';
import { useClassChanges } from '../hooks/use-class-changes';
import { useTimetable } from '../hooks/use-timetable';
import { useWeekFocus } from '../hooks/use-week-focus';
import type { Timetable as TimetableData, TimetableClass } from '../timetable';
import { hourText, weekOf } from '../week';
import type { TimetableCopy } from './copy';

// The weekly timetable (spec 8.5, TT-F-001) in one of its 9.12 states: the week, one day at a time
// on phones (Stage 3 clarification k), and a sheet that adds a class, or changes or deletes the one
// that is pressed.

function Header({ title, children }: { title: ReactNode; children?: ReactNode }) {
  // The button's place is kept, so nothing moves when it arrives.
  return (
    <header className="flex min-h-12 flex-wrap items-center justify-between gap-3">
      {title}
      {children}
    </header>
  );
}

/** The switch between the days, on a phone, and the week. */
function WeekSkeleton() {
  return (
    <>
      <Skeleton className="sm:hidden" height="44px" radius="var(--corner-full)" />
      <Skeleton height="30rem" radius="var(--corner-24)" />
    </>
  );
}

const PAGE = 'flex flex-col gap-4 sm:gap-6';

export function Timetable({ copy }: { copy: TimetableCopy }) {
  const timetable = useTimetable();
  const title = useRef<HTMLHeadingElement>(null);
  const heading = (
    <h1 ref={title} tabIndex={-1} className="font-display text-h1 focus:outline-none">
      {copy.title}
    </h1>
  );
  const value = timetable.state === 'ready' ? timetable.value : null;
  return (
    <main id="main" className={`mx-auto max-w-[1200px] px-4 pt-4 pb-16 sm:pt-6 ${PAGE}`}>
      {value !== null && value.subjects.length > 0 ? (
        <Week copy={copy} heading={heading} timetable={value} />
      ) : (
        <>
          <Header title={heading} />
          {timetable.state === 'loading' && (
            <Loading
              label={copy.loading}
              slowNote={copy.stillLoading}
              className={PAGE}
              testId="timetable-skeleton"
            >
              <WeekSkeleton />
            </Loading>
          )}
          {timetable.state === 'failed' && (
            <DeviceError
              copy={copy}
              retry={() => {
                title.current?.focus();
                timetable.retry();
              }}
            />
          )}
          {value !== null && (
            <NoSubjects copy={copy.noSubjects} mascot="phosphate" headingLevel={2} />
          )}
        </>
      )}
    </main>
  );
}

function loadSheet() {
  return import('./class-sheet');
}

interface WeekProps {
  copy: TimetableCopy;
  heading: ReactNode;
  /** With at least one subject to have classes of. */
  timetable: TimetableData;
}

function Week({ copy, heading, timetable }: WeekProps) {
  const { classes } = timetable;
  const academic = useStudent();
  const college = academic.state === 'ready' ? academic.value.college : null;
  const today = useToday(college?.timezone ?? null);
  const { userId } = useDeviceSync();
  const changes = useClassChanges(userId, copy);
  const sheet = useFormSheet(loadSheet, changes);
  /** The class in the sheet, as it was when that opened; null for a new one. */
  const [opened, setOpened] = useState<TimetableClass | null>(null);
  /** The day a phone shows: the one that was chosen, or that of the class changed last. */
  const [chosen, setChosen] = useState<{ day: string | null; classId: string | null }>({
    day: null,
    classId: null,
  });
  const { areaRef, areaHandlers, addRef, openerRef } = useWeekFocus(opened?.id ?? null);

  const days = weekOf(classes, college?.weekendDays ?? [], copy.timeRange);
  const todayValue = today === null ? undefined : String(isoWeekday(today));
  const followed = classes.find(({ id }) => id === chosen.classId)?.weekday;
  const asked = followed === undefined ? (chosen.day ?? todayValue) : String(followed);
  // Today can be a weekend day without a class.
  const day = days.find(({ value }) => value === asked)?.value ?? days[0]?.value ?? '1';

  function open(next: TimetableClass | null) {
    setOpened(next);
    sheet.show();
  }
  function follow(classId: string) {
    setChosen({ day, classId });
  }

  const add = (
    <Button
      ref={addRef}
      loading={sheet.open && sheet.part.state === 'loading'}
      onClick={() => {
        open(null);
      }}
    >
      {copy.empty.action}
    </Button>
  );
  return (
    <div ref={areaRef} {...areaHandlers} className={PAGE}>
      <Header title={heading}>{classes.length > 0 && add}</Header>
      <SheetNotes
        copy={copy}
        changes={changes}
        sheet={sheet}
        onRetry={() => {
          openerRef.current?.focus();
          sheet.show();
        }}
      />
      {classes.length > 0 ? (
        <WeekGrid
          days={days}
          today={todayValue}
          day={day}
          onDay={(value) => {
            setChosen({ day: value, classId: null });
          }}
          dayLabel={copy.days}
          noClasses={copy.noClasses}
          formatHour={hourText}
          onPress={(id) => {
            open(classes.find((one) => one.id === id) ?? null);
          }}
        />
      ) : (
        <EmptyState
          headingLevel={2}
          illustration={<MovingMascot kind="phosphate" mood="neutral" />}
          title={copy.empty.title}
          text={copy.empty.text}
          action={add}
        />
      )}
      {sheet.part.state === 'ready' && (
        <sheet.part.value.FormSheet
          copy={copy}
          title={opened === null ? copy.empty.action : copy.editTitle}
          sheet={sheet}
          opener={openerRef}
        >
          <sheet.part.value.ClassForm
            copy={copy}
            timetable={timetable}
            opened={opened}
            weekday={Number(day)}
            pending={changes.pending}
            problem={sheet.failed && <DeviceError copy={copy} />}
            onSave={(details, name) => {
              changes.keep(opened, details, name, (id) => {
                follow(id);
                sheet.closeSaved();
              });
            }}
            onDelete={(gone) => {
              // The day stays, also when it was this class that brought it.
              setChosen({ day, classId: null });
              changes.remove(gone, sheet.closeSaved, follow);
            }}
            onCancel={sheet.close}
          />
        </sheet.part.value.FormSheet>
      )}
    </div>
  );
}
