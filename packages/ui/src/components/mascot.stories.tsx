import type { Meta, StoryObj } from '@storybook/nextjs';
import { Mascot, type MascotKind, type MascotMood } from './mascot';

// Mascot (9.7): Pentose, Phosphate and Base, each happy, neutral or sad. Still, for server pages;
// moving-mascot.stories.tsx has the ones with idle loops.

const meta = {
  title: 'Components/Mascot',
  component: Mascot,
  args: { kind: 'pentose', mood: 'happy', label: 'Pentose, happy' },
} satisfies Meta<typeof Mascot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Pentose: Story = {};

export const Phosphate: Story = { args: { kind: 'phosphate', label: 'Phosphate, happy' } };

export const Base: Story = { args: { kind: 'base', label: 'Base, happy' } };

const KINDS: MascotKind[] = ['pentose', 'phosphate', 'base'];
const MOODS: MascotMood[] = ['happy', 'neutral', 'sad'];

export const EveryMood: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 120px)', gap: 24 }}>
      {KINDS.flatMap((kind) =>
        MOODS.map((mood) => (
          <Mascot key={`${kind}-${mood}`} kind={kind} mood={mood} label={`${kind}, ${mood}`} />
        )),
      )}
    </div>
  ),
};
