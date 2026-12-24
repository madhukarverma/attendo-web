import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import type { MascotMood } from './mascot';
import { MovingMascot } from './moving-mascot';
import { SegmentedControl } from './segmented-control';

// MovingMascot (9.7): happy hops, neutral breathes, sad sways. They move in Apple mode; the None
// switch, another tab or scrolling them away stops them.

const meta = {
  title: 'Components/MovingMascot',
  component: MovingMascot,
  args: { kind: 'pentose', mood: 'happy', label: 'Pentose, happy' },
} satisfies Meta<typeof MovingMascot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Happy: Story = {};

export const Neutral: Story = {
  args: { kind: 'phosphate', mood: 'neutral', label: 'Phosphate, neutral' },
};

export const Sad: Story = { args: { kind: 'base', mood: 'sad', label: 'Base, sad' } };

const MOODS = [
  { value: 'happy', label: 'Happy' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'sad', label: 'Sad' },
] as const;

/** The face changes at once, the movement when the loop is back at rest. */
export const NewMood: Story = {
  render: function NewMood() {
    const [mood, setMood] = useState<MascotMood>('happy');
    return (
      <div style={{ display: 'grid', gap: 24, maxWidth: 360 }}>
        <MovingMascot kind="phosphate" mood={mood} />
        <SegmentedControl label="Mood" segments={MOODS} value={mood} onChange={setMood} />
      </div>
    );
  },
};
