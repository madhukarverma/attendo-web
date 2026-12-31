'use client';
import { Button } from '@attendo/ui/components/button';
import { EmptyState } from '@attendo/ui/components/empty-state';
import { MovingMascot } from '@attendo/ui/components/moving-mascot';
import { Skeleton } from '@attendo/ui/components/skeleton';
import { WeekGrid } from '@attendo/ui/components/week-grid';
import { useRef, useState } from 'react';
import { DeviceError } from '../../../lib/device-error';
import { SheetNotes } from '../../../lib/form-sheet/sheet-notes';
import { useFormSheet } from '../../../lib/form-sheet/use-form-sheet';
import { Loading } from '../../../lib/loading';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { NoSubjects } from '../../academics';
import { useClassChanges } from '../hooks/use-class-changes';
import { useShownWeek } from '../hooks/use-shown-week';
import { useTimetable } from '../hooks/use-timetable';
import { useWeekFocus } from '../hooks/use-week-focus';
import type { TimetableClass } from '../timetable';
import { hourText } from '../week';
import type { TimetableCopy } from './copy';

// The weekly timetable (spec 8.5, TT-F-001) in one of its 9.12 states: the week, one day at a time
// on phones (Stage 3 clarification k), and a sheet that adds a class, or changes or deletes the one
// that is pressed.

const PARTS = 'flex flex-col gap-4 sm:gap-6';

/** The switch between the days, on a phone, and the week. */
function WeekSkeleton() {
  return (
    <>
      <Skeleton className="sm:hidden" height="44px" radius="var(--corner-full)" />
      <Skeleton height="30rem" radius="var(--corner-24)" />
    </>
  );
}

function loadSheet() {
  return import('./class-sheet');
}

export function Timetable({ copy }: { copy: TimetableCopy }) {
  const timetable = useTimetable();
  const value = timetable.state === 'ready' ? timetable.value : null;
  const classes = value?.classes ?? [];
  const week = useShownWeek(classes, copy.timeRange);
  const { userId } = useDeviceSync();
  const changes = useClassChanges(userId, copy);
  const sheet = useFormSheet(loadSheet, changes);
  /** The class in the sheet, as it was when that opened; null for a new one. */
  const [opened, setOpened] = useState<TimetableClass | null>(null);
  const { areaRef, areaHandlers, addRef, openerRef, focusClass } = useWeekFocus(opened?.id ?? null);
  const title = useRef<HTMLHeadingElement>(null);

  // Without a week there is nothing to save a class in, and what was typed was for the one that
  // has gone, such as last semester's.
  const hasWeek = value !== null && value.subjects.length > 0;
  if (sheet.open && !hasWeek) sheet.close();

  function open(next: TimetableClass | null) {
    setOpened(next);
    // A phone goes with it, also when another device moves it meanwhile.
    if (next !== null) week.follow(next.id);
    sheet.show();
  }

  const add = (
    <Button
      ref={addRef}
      loading={opened === null && sheet.open && sheet.part.state === 'loading'}
      onClick={() => {
        open(null);
      }}
    >
      {copy.empty.action}
    </Button>
  );
  return (
    <main id="main" className="mx-auto max-w-[1200px] px-4 pt-4 pb-16 sm:pt-6">
      <div ref={areaRef} {...areaHandlers} className={PARTS}>
        {/* The button's place is kept, so nothing moves when it arrives. */}
        <header className="flex min-h-12 flex-wrap items-center justify-between gap-3">
          <h1 ref={title} tabIndex={-1} className="font-display text-h1 focus:outline-none">
            {copy.title}
          </h1>
          {classes.length > 0 && add}
        </header>
        {timetable.state === 'loading' && (
          <Loading
            label={copy.loading}
            slowNote={copy.stillLoading}
            className={PARTS}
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
        {value?.subjects.length === 0 && (
          <NoSubjects copy={copy.noSubjects} mascot="phosphate" headingLevel={2} />
        )}
        {hasWeek && (
          <>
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
                days={week.days}
                today={week.today}
                day={week.day}
                onDay={week.choose}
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
                  timetable={value}
                  opened={opened}
                  weekday={Number(week.day)}
                  pending={changes.pending}
                  problem={sheet.failed && <DeviceError copy={copy} />}
                  onSave={(details, name) => {
                    changes.keep(opened, details, name, (id) => {
                      week.follow(id);
                      sheet.closeSaved();
                    });
                  }}
                  onDelete={(gone) => {
                    // The day stays, also when it was this class that brought it.
                    week.choose(week.day);
                    changes.remove(gone, sheet.closeSaved, (id) => {
                      week.follow(id);
                      focusClass(id);
                    });
                  }}
                  onCancel={sheet.close}
                />
              </sheet.part.value.FormSheet>
            )}
          </>
        )}
      </div>
    </main>
  );
}
