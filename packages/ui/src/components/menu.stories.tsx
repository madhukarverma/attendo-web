import {
  CalendarDotsIcon,
  GearSixIcon,
  SignOutIcon,
  UserIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { useState } from 'react';
import { Button } from './button';
import { IconButton } from './icon-button';
import { Menu } from './menu';

// Menu (MOT-U-008): it grows from its button. Links, one to the page shown now, and actions, in
// groups. The story checks open it, look at it and press beside it.

function Demo() {
  const [signedOut, setSignedOut] = useState(false);
  const [marks, setMarks] = useState(0);
  return (
    <div style={{ minHeight: 320 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <Menu
          trigger={
            <IconButton
              variant="secondary"
              label="Your account"
              icon={<UserIcon size={24} weight="bold" />}
            />
          }
          groups={[
            [
              { href: '#groups', label: 'Groups', icon: UsersThreeIcon },
              { href: '#calendar', label: 'Calendar', icon: CalendarDotsIcon },
              { href: '#settings', label: 'Settings', icon: GearSixIcon, current: true },
            ],
            [
              {
                label: 'Sign out',
                icon: SignOutIcon,
                onSelect: () => {
                  setSignedOut(true);
                },
              },
            ],
          ]}
        />
      </div>
      <p>
        {signedOut ? 'Signed out' : 'Signed in'}, {marks} marked
      </p>
      <Button
        variant="secondary"
        onClick={() => {
          setMarks((count) => count + 1);
        }}
      >
        Mark present
      </Button>
    </div>
  );
}

const meta = { title: 'Components/Menu', component: Demo } satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Closed: Story = {};
