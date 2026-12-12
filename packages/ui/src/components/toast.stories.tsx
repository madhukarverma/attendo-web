import type { Meta, StoryObj } from '@storybook/nextjs';
import { useEffect } from 'react';
import { Button } from './button';
import { Toaster, showToast } from './toast';

// Toast (9.6): bottom centre above the navigation, --ink with --paper text, 5 seconds, an
// optional action. The "Shown" stories open one on load for the story checks.

function Demo({ message, action, open }: { message: string; action?: string; open: boolean }) {
  const show = () => {
    showToast(
      message,
      action === undefined ? undefined : { label: action, onClick: () => undefined },
    );
  };
  useEffect(() => {
    // Opens once when the story loads.
    if (open) show();
  }, []);
  return (
    <>
      <Button variant="secondary" onClick={show}>
        Show toast
      </Button>
      <Toaster label="Notifications" />
    </>
  );
}

const meta = {
  title: 'Components/Toast',
  component: Demo,
  args: { message: 'Marked present in Data Structures', open: true },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Shown: Story = {};

export const ShownWithAction: Story = { args: { action: 'Undo' } };

export const OnPress: Story = { args: { open: false } };
