import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { SUBJECT_TOKENS } from '../color/tokens';
import { Button } from './button';
import { ProgressBar } from './progress-bar';

// ProgressBar (9.6): the fill in the subject's or the status colour, the marker at the target.

const meta = {
  title: 'Components/ProgressBar',
  component: ProgressBar,
  args: { value: 82, color: 'var(--ok)', target: 75, label: '82%, target 75%' },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 326 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AboveTarget: Story = {};

export const BelowTarget: Story = {
  args: { value: 61.5, color: 'var(--bad)', label: '61.5%, target 75%' },
};

export const WithoutTarget: Story = {
  args: { value: 40, color: 'var(--subject-0)', target: undefined, label: '40% of the syllabus' },
};

export const EmptyAndFull: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      <ProgressBar value={0} color="var(--bad)" target={75} label="0%, target 75%" />
      <ProgressBar value={100} color="var(--ok)" target={100} label="100%, target 100%" />
    </div>
  ),
};

export const SubjectColours: Story = {
  render: () => (
    <div style={{ display: 'grid', gap: 16 }}>
      {SUBJECT_TOKENS.map((token, index) => (
        <ProgressBar key={token} value={95 - index * 10} color={`var(--${token})`} target={75} />
      ))}
    </div>
  ),
};

/** A new value moves the fill on the settle spring. */
export const NewValue: Story = {
  render: function NewValue() {
    const [value, setValue] = useState(60);
    return (
      <div style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
        <div style={{ width: '100%' }}>
          <ProgressBar value={value} color="var(--subject-6)" target={75} />
        </div>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setValue(value === 60 ? 90 : 60);
          }}
        >
          Change the value
        </Button>
      </div>
    );
  },
};
