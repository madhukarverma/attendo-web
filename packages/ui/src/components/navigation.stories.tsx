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
import { createContext, use } from 'react';
import { Navigation, PlainLink, type NavItem, type NavLinkProps } from './navigation';
import { Spinner } from './spinner';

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

// As the app does it: its link knows whether it has been pressed, and `mark` asks.
const Pressed = createContext(false);

function PressedClasses({ children, ...rest }: NavLinkProps) {
  return (
    <PlainLink {...rest}>
      <Pressed value={rest.href === '/classes'}>{children}</Pressed>
    </PlainLink>
  );
}

function Mark() {
  return use(Pressed) && <Spinner />;
}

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

/** Classes has been pressed, and its page is on its way (PERF-N-004). */
export const OnItsWay: Story = { args: { link: PressedClasses, mark: <Mark /> } };
