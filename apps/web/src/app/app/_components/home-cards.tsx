'use client';
import type { HomeLayout } from '@attendo/db';
import { Fragment, type ReactNode } from 'react';
import { useDeviceSync } from '../../../lib/sync/sync-provider';
import { useDeviceData } from '../../../lib/sync/use-device-data';

type HomeCard = HomeLayout['order'][number];

async function loadReader() {
  const { watchHomeLayout } = await import('./home-layout');
  return watchHomeLayout;
}

/** Home's cards (spec 8.3, HOME-F-002) in the student's own order, without those they hide. Until
 * this device has said which, all of them. */
export function HomeCards({ cards }: { cards: Partial<Record<HomeCard, ReactNode>> }) {
  const layout = useDeviceData(loadReader, useDeviceSync().userId);
  const all = Object.keys(cards) as HomeCard[];
  const { order, hidden } = layout.state === 'ready' ? layout.value : { order: all, hidden: [] };
  // One that the layout doesn't name comes last.
  const shown = [...new Set([...order, ...all])].filter((card) => !hidden.includes(card));
  return (
    <div className="grid items-start gap-4 lg:grid-cols-2">
      {shown.map((card) => (
        <Fragment key={card}>{cards[card]}</Fragment>
      ))}
    </div>
  );
}
