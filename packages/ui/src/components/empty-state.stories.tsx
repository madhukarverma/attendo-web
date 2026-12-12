import type { Meta, StoryObj } from '@storybook/nextjs';
import { Button } from './button';
import { EmptyState } from './empty-state';

// EmptyState (9.6, 9.12). The mascots arrive with their stage; a plain shape stands in here.

function Placeholder() {
  return (
    <div
      style={{
        width: 120,
        height: 120,
        borderRadius: 'var(--corner-full)',
        background: 'var(--surface-2)',
      }}
    />
  );
}

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  args: {
    title: 'No subjects yet',
    text: 'Add your subjects to start counting classes.',
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const TextOnly: Story = {};

export const WithAction: Story = { args: { action: <Button>Add subjects</Button> } };

export const WithIllustration: Story = {
  args: { illustration: <Placeholder />, action: <Button>Add subjects</Button> },
};
