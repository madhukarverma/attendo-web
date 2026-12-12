import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { SegmentedControl } from './segmented-control';

// SegmentedControl (9.6): the pill slides on the snappy spring; arrow keys move the choice.

type Theme = 'light' | 'dark' | 'system';

const SEGMENTS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match device' },
] as const;

function Demo({ initial }: { initial: Theme }) {
  const [value, setValue] = useState<Theme>(initial);
  return (
    <div style={{ maxWidth: 360 }}>
      <SegmentedControl label="Theme" segments={SEGMENTS} value={value} onChange={setValue} />
    </div>
  );
}

const meta = {
  title: 'Components/SegmentedControl',
  component: Demo,
  args: { initial: 'system' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ThirdSelected: Story = {};

export const FirstSelected: Story = { args: { initial: 'light' } };

export const TwoSegments: Story = {
  render: function TwoSegments() {
    const [value, setValue] = useState<'week' | 'term'>('week');
    return (
      <div style={{ maxWidth: 240 }}>
        <SegmentedControl
          label="Range"
          segments={[
            { value: 'week', label: 'Week' },
            { value: 'term', label: 'Term' },
          ]}
          value={value}
          onChange={setValue}
        />
      </div>
    );
  },
};
