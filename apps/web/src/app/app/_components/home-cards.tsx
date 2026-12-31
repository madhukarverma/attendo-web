'use client';
import { cardsInOrder } from '@attendo/core';
import type { ReactNode } from 'react';
import { prepaintStyle } from '../../../lib/appearance/home-layout';
import { useHomeLayout } from '../../../lib/appearance/use-home-layout';
import type { HomeCard } from './home-copy';

/** On a device that doesn't know the student's cards yet this one shows, since it has what is
 * largest on Home (PERF-N-002); the others wait for the first pull, or 10 seconds without one. */
const FIRST: HomeCard = 'attendance';

/** Home's cards (spec 8.3, HOME-F-002) in the student's own order, without those they hide. */
export function HomeCards({ cards }: { cards: Partial<Record<HomeCard, ReactNode>> }) {
  const all = Object.keys(cards) as HomeCard[];
  const layout = useHomeLayout();
  // In the page's HTML all of them are there: the pre-paint script has said which show, and where.
  const placed = layout === null;
  const { order, hidden } = placed || layout === 'unknown' ? { order: all, hidden: [] } : layout;
  const waits = (card: HomeCard) => layout === 'unknown' && card !== FIRST;
  return (
    <div data-blocks className="grid items-start gap-4 lg:grid-cols-2">
      {cardsInOrder({ order }, all)
        .filter((card) => !hidden.includes(card))
        .map((card) => (
          <div
            key={card}
            className={waits(card) ? 'reveal-after-10s' : undefined}
            style={placed ? prepaintStyle(card, card === FIRST ? 'block' : 'none') : undefined}
          >
            {cards[card]}
          </div>
        ))}
    </div>
  );
}
