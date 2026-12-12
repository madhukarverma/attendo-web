import {
  BellIcon,
  CalendarBlankIcon,
  ChalkboardTeacherIcon,
  ChartBarIcon,
  GearSixIcon,
  HouseIcon,
  ListChecksIcon,
  TableIcon,
  TimerIcon,
  UserCircleIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react';
import type { Meta, StoryObj } from '@storybook/nextjs';
import { Navigation, type NavItem } from './navigation';

// Navigation (9.6): a bottom bar on phones, a 248 px sidebar from 1024 px with the secondary
// items after the 5 primary ones. Resize the canvas, or see the Wide story.

const PRIMARY: readonly NavItem[] = [
  { href: '/', label: 'Home', icon: HouseIcon, exact: true },
  { href: '/classes', label: 'Classes', icon: ChalkboardTeacherIcon },
  { href: '/tasks', label: 'Tasks', icon: ListChecksIcon },
  { href: '/focus', label: 'Focus', icon: TimerIcon },
  { href: '/stats', label: 'Stats', icon: ChartBarIcon },
];

const SECONDARY: readonly NavItem[] = [
  { href: '/groups', label: 'Groups', icon: UsersThreeIcon },
  { href: '/calendar', label: 'Calendar', icon: CalendarBlankIcon },
  { href: '/timetable', label: 'Timetable', icon: TableIcon },
  { href: '/friends', label: 'Friends', icon: UserCircleIcon },
  { href: '/notifications', label: 'Notifications', icon: BellIcon },
  { href: '/settings', label: 'Settings', icon: GearSixIcon },
];

const meta = {
  title: 'Components/Navigation',
  component: Navigation,
  args: { label: 'Main', primary: PRIMARY, secondary: SECONDARY, pathname: '/' },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div style={{ minHeight: '100vh' }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Navigation>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OnHome: Story = {};

export const OnAChildPage: Story = { args: { pathname: '/classes/data-structures' } };

export const OnASecondaryPage: Story = { args: { pathname: '/settings' } };
