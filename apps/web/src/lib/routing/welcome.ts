/**
 * Onboarding's finish opens `/app?welcome=1`, and Home shows its one-time welcome card for it
 * (spec 8.2). Kept here so onboarding and the shell share it.
 */
export const WELCOME_PARAM = 'welcome';

/** Whether Home shows the welcome card for these search params. */
export function showsWelcome(params: Record<string, string | string[] | undefined>): boolean {
  return params[WELCOME_PARAM] === '1';
}

/** Where onboarding's finish goes: Home with the welcome card. */
export function welcomePath(): string {
  return `/app?${WELCOME_PARAM}=1`;
}
