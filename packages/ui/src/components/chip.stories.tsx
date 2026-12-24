import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { Chip, StaticChip } from './chip';

// Chip (9.6): 32 px; a toggle (aria-pressed) or a static label.

const meta = {
  title: 'Components/Chip',
  component: Chip,
  args: { children: 'Elective' },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Unselected: Story = {};

export const Selected: Story = { args: { selected: true } };

export const Disabled: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
      <Chip disabled>Theory</Chip>
      <Chip disabled selected>
        Lab
      </Chip>
    </div>
  ),
};

export const Static: Story = { render: () => <StaticChip>Lab</StaticChip> };

export const Group: Story = {
  render: function Group() {
    const [chosen, setChosen] = useState<readonly string[]>(['Theory']);
    const toggle = (name: string) => {
      setChosen((current) =>
        current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
      );
    };
    return (
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
        {['Theory', 'Lab', 'Tutorial'].map((name) => (
          <Chip
            key={name}
            selected={chosen.includes(name)}
            onClick={() => {
              toggle(name);
            }}
          >
            {name}
          </Chip>
        ))}
      </div>
    );
  },
};
