import type { Meta, StoryObj } from '@storybook/nextjs';
import { Card } from './card';

// Card (9.6): radius 24, padding 16 (24 from 640 px). Interactive cards carry the shadow.

const meta = {
  title: 'Components/Card',
  component: Card,
  args: {
    children: (
      <>
        <h3 style={{ margin: 0 }}>Data Structures</h3>
        <p style={{ margin: 'var(--space-2) 0 0', color: 'var(--ink-2)' }}>
          18 of 22 classes, 81.8%
        </p>
      </>
    ),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 360 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Static: Story = {};

export const Interactive: Story = { args: { interactive: true } };

export const AsSection: Story = { args: { as: 'section', 'aria-label': 'Today' } };
