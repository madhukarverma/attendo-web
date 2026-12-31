'use client';
import { semesterMovePutOff } from '@attendo/core';
import { Button } from '@attendo/ui/components/button';
import { Card } from '@attendo/ui/components/card';
import Link from 'next/link';
import { useId } from 'react';
import { fill } from '../../../lib/copy';
import { formatDay } from '../../../lib/dates';
import { LinkLabel } from '../../../lib/link-status';
import { reportLazily } from '../../../lib/sentry/report-lazily';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useDeviceData } from '../../../lib/sync/use-device-data';
import { useSemesterMove } from '../hooks/use-semester-move';
import type { NextSemesterCopy } from './copy';

// The card at the top of Home that offers the move to the next semester (ACAD-F-002). Its button
// opens the flow in Settings › Academics; "Later" puts it off on this device.

async function loadReader() {
  const { watchLater } = await import('../semester-move-store');
  return watchLater;
}

async function putOff(userId: string, today: string): Promise<void> {
  const { saveLater } = await import('../semester-move-store');
  await saveLater(userId, today);
}

/**
 * As the card's title arrives, the card fades in (9.8, enter) while what is below it slides out of
 * its way (settle): one arrival, not two siblings of a list (MOT-U-007). The card comes seconds
 * after Home on a device that is new, and its title is longer than Home's figure: shown at once, it
 * would be the largest paint, so late (PERF-N-001). `will-change` stays, or the end of the fade is a
 * new paint of the title, which counts after all.
 */
function slideBelow(title: HTMLElement | null): void {
  const card = title?.closest('section');
  const below = card?.nextElementSibling;
  if (!card || !(below instanceof HTMLElement)) return;
  card.style.transition = 'none';
  card.style.opacity = '0';
  card.style.willChange = 'opacity';
  below.style.transition = 'none';
  below.style.translate = `0 ${String(card.offsetTop - below.offsetTop)}px`;
  // The browser has to see both as they were, to move them from there.
  below.getBoundingClientRect();
  card.style.transition =
    'opacity var(--motion-enter-duration, 0ms) var(--motion-enter-easing, linear)';
  card.style.opacity = '';
  below.style.transition =
    'translate var(--motion-settle-duration, 0ms) var(--motion-settle-easing, linear)';
  below.style.translate = '';
}

export function NextSemester({ copy }: { copy: NextSemesterCopy }) {
  const { userId } = useDeviceSync();
  const move = useSemesterMove();
  const later = useDeviceData(loadReader, move && userId);
  const titleId = useId();
  if (move === null || later.state !== 'ready') return null;
  const { next, today } = move;
  if (later.value !== null && semesterMovePutOff(later.value, today)) return null;
  const semester = copy.semesters[next.semesterNumber - 1] ?? next.name;
  return (
    <Card as="section" className="flex flex-col items-start gap-3" aria-labelledby={titleId}>
      <h2 ref={slideBelow} id={titleId} className="text-h3">
        {fill(today < next.startsOn ? copy.starts : copy.started, {
          semester,
          day: formatDay(next.startsOn),
        })}
      </h2>
      <p className="text-ink-2">{copy.text}</p>
      <div className="flex flex-wrap gap-2">
        <Link href="/app/settings/academics?move=1" className="ui-button ui-button--primary">
          <LinkLabel>{fill(copy.setUp, { semester })}</LinkLabel>
        </Link>
        <Button
          variant="ghost"
          onClick={(event) => {
            // The card goes: the focus waits at the page's heading.
            const main = event.currentTarget.closest('main');
            main?.querySelector<HTMLElement>('h1[tabindex="-1"]')?.focus();
            putOff(userId, today).catch(reportLazily);
          }}
        >
          {copy.later}
        </Button>
      </div>
    </Card>
  );
}
