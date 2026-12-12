import type { Meta, StoryObj } from '@storybook/nextjs';
import { Card } from './card';
import { Skeleton } from './skeleton';

// Skeleton (9.6): blocks the size of what comes; the shimmer runs only in Apple motion mode
// (switch Motion in the toolbar).

const meta = {
  title: 'Components/Skeleton',
  component: Skeleton,
  args: { height: '20px', width: '240px' },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Line: Story = {};

export const SubjectCard: Story = {
  render: () => (
    <div style={{ maxWidth: 360 }} aria-busy="true">
      <Card>
        <Skeleton height="24px" width="60%" />
        <div style={{ height: 'var(--space-2)' }} />
        <Skeleton height="16px" width="40%" />
        <div style={{ height: 'var(--space-4)' }} />
        <Skeleton height="10px" radius="var(--corner-full)" />
      </Card>
    </div>
  ),
};
