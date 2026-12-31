'use client';
import { cardsInOrder, moveCard, showCard } from '@attendo/core';
import type { HomeLayout } from '@attendo/db';
import { IconButton } from '@attendo/ui/components/icon-button';
import { ArrowDownIcon, ArrowUpIcon } from '@phosphor-icons/react/ssr';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { fill } from '../../../lib/copy';
import { DeviceError } from '../../../lib/device-error';
import { slideTo } from '../../../lib/slide-below';
import type { EditHomeCopy, HomeCard, NamedCard } from './home-copy';

// What is in the "Edit Home" sheet (HOME-F-002), a chunk of its own: every card, in its order.

export { FormSheet } from '../../../lib/form-sheet/form-sheet';

const MOVES = [
  { way: 'up', Icon: ArrowUpIcon },
  { way: 'down', Icon: ArrowDownIcon },
] as const;

export interface CardListProps {
  copy: EditHomeCopy;
  cards: readonly NamedCard[];
  layout: HomeLayout;
  /** The last change couldn't be saved. */
  failed: boolean;
  onChange: (next: HomeLayout) => void;
}

export function CardList({ copy, cards, layout, failed, onChange }: CardListProps) {
  const list = useRef<HTMLUListElement>(null);
  const [said, setSaid] = useState('');
  const ids = cards.map(({ id }) => id);
  const order = cardsInOrder(layout, ids);
  const nameOf = (card: HomeCard) => cards.find(({ id }) => id === card)?.name ?? '';

  function move(card: HomeCard, way: 'up' | 'down', pressed: HTMLElement) {
    const next = moveCard(layout, ids, card, way);
    const rows = [...(list.current?.children ?? [])] as HTMLElement[];
    slideTo(rows, () => {
      flushSync(() => {
        onChange(next);
        setSaid(
          fill(copy.moved, {
            name: nameOf(card),
            place: String(cardsInOrder(next, ids).indexOf(card) + 1),
            count: String(ids.length),
          }),
        );
      });
    });
    // Its row may have been taken out and put back, which loses the focus.
    pressed.focus();
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink-2">{copy.lead}</p>
      <ul ref={list} className="flex flex-col gap-2">
        {order.map((card, at) => (
          <li
            key={card}
            className="flex min-h-12 flex-wrap items-center justify-end rounded-16 border border-line bg-surface py-1 pr-1 pl-4"
          >
            {/* On a narrow phone what a card can be told goes below its name. */}
            <span className="grow basis-[6.5rem] font-semibold">{nameOf(card)}</span>
            <div className="flex items-center gap-1">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-2 px-2">
                <input
                  type="checkbox"
                  aria-label={fill(copy.showNamed, { name: nameOf(card) })}
                  checked={!layout.hidden.includes(card)}
                  onChange={(event) => {
                    onChange(showCard(layout, card, event.currentTarget.checked));
                  }}
                  className="size-6 shrink-0 cursor-pointer accent-ink"
                />
                {copy.show}
              </label>
              {MOVES.map(({ way, Icon }) => {
                const end = at === (way === 'up' ? 0 : order.length - 1);
                return (
                  <IconButton
                    key={way}
                    label={fill(copy[way], { name: nameOf(card) })}
                    icon={<Icon size={24} weight="bold" />}
                    // Not `disabled`: it keeps the focus when a press has brought its card there.
                    aria-disabled={end || undefined}
                    onClick={(event) => {
                      if (!end) move(card, way, event.currentTarget);
                    }}
                  />
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <p role="status" className="sr-only">
        {said}
      </p>
      {failed && <DeviceError copy={copy} />}
    </div>
  );
}
