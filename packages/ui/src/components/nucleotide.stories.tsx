import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { Button } from './button';
import { Nucleotide } from './nucleotide';

// The onboarding finish (9.7): the three shapes slide together once, in 600 ms.

const meta = {
  title: 'Components/Nucleotide',
  component: Nucleotide,
  args: { label: 'Phosphate, Pentose and Base, joined' },
} satisfies Meta<typeof Nucleotide>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Joined: Story = {};

export const Small: Story = { args: { size: 64 } };

/** Plays as it appears; "Play again" puts a new one in its place. */
export const Plays: Story = {
  render: function Plays() {
    const [run, setRun] = useState(1);
    return (
      <div style={{ display: 'grid', gap: 24, justifyItems: 'start' }}>
        <Nucleotide key={run} play />
        <Button
          variant="secondary"
          onClick={() => {
            setRun(run + 1);
          }}
        >
          Play again
        </Button>
      </div>
    );
  },
};
