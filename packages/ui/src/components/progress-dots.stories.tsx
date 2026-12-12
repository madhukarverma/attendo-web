import type { Meta, StoryObj } from '@storybook/nextjs';
import { ProgressDots } from './progress-dots';

// The onboarding step dots (ONB-F-005): done, current and still to come.

const meta = {
  title: 'Components/ProgressDots',
  component: ProgressDots,
  args: { count: 4, current: 2, label: 'Step 2 of 4' },
} satisfies Meta<typeof ProgressDots>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SecondStep: Story = {};

export const FirstStep: Story = { args: { current: 1, label: 'Step 1 of 4' } };

export const LastStep: Story = { args: { current: 4, label: 'Step 4 of 4' } };
