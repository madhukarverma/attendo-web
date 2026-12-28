import type { Meta, StoryObj } from '@storybook/nextjs';
import { useEffect, useRef } from 'react';
import { Button } from './button';
import { hideToast, showToast, Toaster } from './toast';

// Toast (9.6): bottom centre above the navigation, --ink with --paper text, 5 seconds, an
// optional action. One with a closing button stays until one of its buttons is pressed. The "Shown"
// stories open one on load for the story checks. In "One slot" each press shows the next toast in
// the place of the one before.

interface DemoProps {
  message: string;
  action?: string;
  close?: string;
  open: boolean;
}

function Demo({ message, action, close, open }: DemoProps) {
  const show = () => {
    showToast(message, {
      action: action === undefined ? undefined : { label: action, onClick: () => undefined },
      close,
    });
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

export const ShownUntilClosed: Story = {
  args: { message: 'A new version is ready', action: 'Reload', close: 'Close' },
};

export const OnPress: Story = { args: { open: false } };

function Counter() {
  const presses = useRef(0);
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          presses.current += 1;
          showToast(`Marked ${String(presses.current)}`, { slot: 'mark' });
        }}
      >
        Mark
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          hideToast('mark');
        }}
      >
        Leave
      </Button>
      <Toaster label="Notifications" />
    </>
  );
}

export const OneSlot: Story = { render: () => <Counter /> };
