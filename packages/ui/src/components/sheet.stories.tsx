import type { Meta, StoryObj } from '@storybook/nextjs';
import { useRef, useState } from 'react';
import { Button } from './button';
import { Sheet } from './sheet';
import { TextField } from './text-field';
import { showToast, Toaster } from './toast';

// Sheet (9.6): from below on phones, with its handle; a centred dialog from 640 px. The stories
// open on load, for the story checks. "Save" shows a toast, which lies over the sheet.

function Demo({
  title,
  fields,
  initiallyOpen,
  refuses,
}: {
  title: string;
  fields: readonly string[];
  initiallyOpen: boolean;
  refuses: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [asked, setAsked] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <Button
        ref={button}
        onClick={() => {
          setOpen(true);
        }}
      >
        Add subject
      </Button>
      <p>Asked to close: {asked}</p>
      <Sheet
        open={open}
        onClose={() => {
          setAsked((times) => times + 1);
          if (!refuses) setOpen(false);
        }}
        title={title}
        closeLabel="Close"
        opener={button}
      >
        <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
          {fields.map((label) => (
            <TextField key={label} label={label} />
          ))}
          <Button
            onClick={() => {
              showToast('Subject saved', { action: { label: 'Undo', onClick: () => undefined } });
            }}
          >
            Save
          </Button>
        </div>
      </Sheet>
      <Toaster label="Notifications" />
    </>
  );
}

const meta = {
  title: 'Components/Sheet',
  component: Demo,
  args: {
    title: 'Add subject',
    fields: ['Name', 'Code'],
    initiallyOpen: true,
    refuses: false,
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Open: Story = {};

/** Longer than the screen: its top part stays, the rest scrolls. */
export const Long: Story = {
  args: {
    title: 'Add a subject that has quite a long name to fit in here',
    fields: ['Name', 'Code', 'Teacher', 'Room', 'Target', 'Lecture hours', 'Credits', 'Notes'],
  },
};

export const OnPress: Story = { args: { initiallyOpen: false } };

/** The app may keep it open, with changes that aren't saved, say: it springs back. */
export const StaysOpen: Story = { args: { refuses: true } };
