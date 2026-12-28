// The settings module's entry (4.5, spec 8.12): the /app/settings screens; and, for the avatar's
// menu, signing out (4.4.9) with what can stand in its way.
export { AccountScreen } from './components/account-screen';
export { AppearanceScreen } from './components/appearance-screen';
export { SectionScreen, SectionSoon } from './components/section-screen';
export { SettingsScreen } from './components/settings-screen';
export { SignOutNote } from './components/sign-out-note';
export { SignOutProvider, useSignOut } from './components/sign-out-provider';
export type { SignOutCopy } from './copy';
export { signOutCopy } from './copy-server';
export { isSection, SECTIONS } from './sections';
export type { Section } from './sections';
