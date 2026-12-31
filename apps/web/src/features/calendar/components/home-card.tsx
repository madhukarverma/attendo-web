'use client';
import { Card } from '@attendo/ui/components/card';
import { Skeleton } from '@attendo/ui/components/skeleton';
import type { Route } from 'next';
import Link from 'next/link';
import { useId, useRef, type ReactNode } from 'react';
import { DeviceError } from '../../../lib/device-error';
import { LinkLabel } from '../../../lib/link-status';
import { Loading, type Loaded } from '../../../lib/loading';
import { useSlideBelow } from '../../../lib/slide-below';
import type { HomeCardCopy } from './copy';

// What Home's "Next class" and "Exams" have in common (spec 8.3, 9.12): the title from the first
// paint on, then what the student's days say, and a link to the page with all of it. One line and
// the link have the skeleton's room; a card that gets more moves what is below it out of the way
// (PERF-N-001).

const LINES = 'flex flex-col items-start gap-3';

export interface HomeCardProps {
  copy: HomeCardCopy;
  /** What the card waits for: it shows its children once that is known. */
  days: Loaded<unknown>;
  href: Route;
  /** The link's words, where they aren't `copy.open`. */
  action?: string;
  testId: string;
  children: ReactNode;
}

export function HomeCard({
  copy,
  days,
  href,
  action = copy.open,
  testId,
  children,
}: HomeCardProps) {
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const content = useSlideBelow(days.state === 'ready');
  return (
    <Card as="section" className="flex flex-col gap-3" aria-labelledby={titleId}>
      <h2 ref={title} id={titleId} tabIndex={-1} className="text-h3 focus:outline-none">
        {copy.title}
      </h2>
      <div className="min-h-[84px]">
        {days.state === 'loading' && (
          <Loading
            label={copy.loading}
            slowNote={copy.stillLoading}
            className={LINES}
            testId={testId}
          >
            {/* With the slow note's room as high as one line and the link: nothing moves below. */}
            <Skeleton width="14rem" height="40px" radius="var(--corner-16)" />
          </Loading>
        )}
        {days.state === 'failed' && (
          <DeviceError
            copy={copy}
            retry={() => {
              // The note goes, and its button with it.
              title.current?.focus();
              days.retry();
            }}
          />
        )}
        {days.state === 'ready' && (
          <div ref={content} className={LINES}>
            {children}
            <Link href={href} className="ui-button ui-button--secondary">
              <LinkLabel>{action}</LinkLabel>
            </Link>
          </div>
        )}
      </div>
    </Card>
  );
}
