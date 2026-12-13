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

/** Built in Stage 1 (TG12): Academics comes from the academics module, the others from here. */
export const READY_SECTIONS = [
  'academics',
  'appearance',
  'account',
] as const satisfies readonly Section[];

export function isSection(value: string): value is Section {
  return (SECTIONS as readonly string[]).includes(value);
}
