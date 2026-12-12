import type { NavItem } from '@attendo/ui/components/navigation';
// The /ssr build: no context provider, so less code in the shell (as in the auth screens).
import {
  BellIcon,
  CalendarDotsIcon,
  ChartBarIcon,
  CheckSquareIcon,
  GearSixIcon,
  HouseIcon,
  ListChecksIcon,
  TableIcon,
  TimerIcon,
  UsersIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react/ssr';
import type { Destination, ShellCopy } from './shell-copy';
import { PRIMARY, SECONDARY } from './shell-copy';

// The 9.6 navigation: on phones the 5 primary destinations, from 1024 px the sidebar with the
// same 5 and then the others (9.9: secondary items live in the sidebar, Settings and the header).

const DESTINATIONS: Record<Destination, Omit<NavItem, 'label'>> = {
  home: { href: '/app', icon: HouseIcon, exact: true },
  classes: { href: '/app/classes', icon: CheckSquareIcon },
  tasks: { href: '/app/tasks', icon: ListChecksIcon },
  focus: { href: '/app/focus', icon: TimerIcon },
  stats: { href: '/app/stats', icon: ChartBarIcon },
  groups: { href: '/app/groups', icon: UsersThreeIcon },
  calendar: { href: '/app/calendar', icon: CalendarDotsIcon },
  timetable: { href: '/app/timetable', icon: TableIcon },
  friends: { href: '/app/friends', icon: UsersIcon },
  notifications: { href: '/app/notifications', icon: BellIcon },
  settings: { href: '/app/settings', icon: GearSixIcon },
};

export function destination(name: Destination, copy: ShellCopy): NavItem {
  return { ...DESTINATIONS[name], label: copy.nav[name] };
}

export function navItems(copy: ShellCopy): { primary: NavItem[]; secondary: NavItem[] } {
  return {
    primary: PRIMARY.map((name) => destination(name, copy)),
    secondary: SECONDARY.map((name) => destination(name, copy)),
  };
}
