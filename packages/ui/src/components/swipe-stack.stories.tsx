import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { Button } from './button';
import { SwipeStack, type SwipeDirection } from './swipe-stack';

// SwipeStack (8.4): the card in front goes with a finger or the mouse, and a stamp says what letting
// go of it would mean. The buttons send it off, or bring the last one back, without a finger. The
// real rules are in packages/core; here a card goes when it is a quarter of its size from its place,
// or would be in a tenth of a second.

const SUBJECTS = [
  { id: 'DSA', name: 'Data Structures and Applications' },
  { id: 'Maths', name: 'Mathematical Foundations of Computer Applications' },
  { id: 'OS', name: 'Operating Systems' },
];

const STAMPS = { right: 'PRESENT', left: 'ABSENT', down: 'NO CLASS', up: 'PRESENT ×2' };

interface Place {
  x: number;
  y: number;
}

function lean({ x, y }: Place) {
  const sideways = Math.abs(x) >= Math.abs(y);
  const direction: SwipeDirection = sideways ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
  return { direction, progress: Math.min(1, 4 * Math.max(Math.abs(x), Math.abs(y))) };
}

function decide({ x, y }: Place, speed: Place) {
  const { direction, progress } = lean({ x: x + speed.x / 10, y: y + speed.y / 10 });
  return progress === 1 ? direction : null;
}

function Demo({
  gone: before,
  readOnly,
  refuses,
}: {
  gone: readonly (SwipeDirection | null)[];
  readOnly: boolean;
  refuses: boolean;
}) {
  const [gone, setGone] = useState(before);
  const [swiped, setSwiped] = useState(0);
  const front = gone.indexOf(null);
  const last = front === -1 ? gone.length - 1 : front - 1;
  const put = (index: number, direction: SwipeDirection | null) => {
    setGone((all) => all.map((one, place) => (place === index ? direction : one)));
  };
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)', maxWidth: 358 }}>
      <div style={{ height: 240, display: 'grid' }}>
        <SwipeStack
          cards={SUBJECTS.map(({ id, name }, index) => ({
            id,
            gone: gone[index] ?? null,
            content: (
              <>
                <h2 style={{ margin: 0 }}>{id}</h2>
                <p style={{ margin: 0 }}>{name}</p>
              </>
            ),
          }))}
          front={SUBJECTS[front]?.id ?? null}
          stamps={STAMPS}
          lean={lean}
          decide={decide}
          onSwipe={(id, direction) => {
            setSwiped((times) => times + 1);
            if (!refuses)
              put(
                SUBJECTS.findIndex((subject) => subject.id === id),
                direction,
              );
          }}
          readOnly={readOnly}
        >
          {front === -1 && <p>All caught up!</p>}
        </SwipeStack>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        {(['left', 'down', 'right', 'up'] as const).map((direction) => (
          <Button
            key={direction}
            size="sm"
            variant="secondary"
            onClick={() => {
              put(front, direction);
            }}
          >
            {STAMPS[direction]}
          </Button>
        ))}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            put(last, null);
          }}
        >
          Undo
        </Button>
      </div>
      <p style={{ margin: 0 }}>Swiped by hand: {swiped}</p>
    </div>
  );
}

const meta = {
  title: 'Components/SwipeStack',
  component: Demo,
  args: { gone: [null, null, null], readOnly: false, refuses: false },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Full: Story = {};

/** The last one: nothing waits behind it. */
export const OneLeft: Story = { args: { gone: ['right', 'left', null] } };

/** What lies under the cards shows when none is left. */
export const NoneLeft: Story = { args: { gone: ['right', 'left', 'down'] } };

/** For a day that can't be marked. */
export const ReadOnly: Story = { args: { readOnly: true } };

/** The app may leave a card where it is: it springs back. */
export const StaysPut: Story = { args: { refuses: true } };
