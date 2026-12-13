// The settings sections (spec 8.12), in the spec's order, and the ones built so far. The rest
// arrive with their stages (Profile 8, Notifications 5, Calendar sync 3, Privacy and Data and
// Feedback 8, About 10); until then their pages say so.

export const SECTIONS = [
  'profile',
  'academics',
  'appearance',
  'notifications',
  'calendar-sync',
  'privacy',
  'data',
  'feedback',
  'account',
  'about',
] as const;

export type Section = (typeof SECTIONS)[number];

/** Built in Stage 1 TG12 part 1; Academics follows in part 2. */
export const READY_SECTIONS = ['appearance', 'account'] as const satisfies readonly Section[];

type ReadySection = (typeof READY_SECTIONS)[number];

export function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}

export function isReady(section: Section): section is ReadySection {
  return (READY_SECTIONS as readonly string[]).includes(section);
}
