// AUTH-F-002: the display name asked for at sign-up and on /welcome (`profiles.display_name`).
import { codePointLength } from '../text.ts';

export const DISPLAY_NAME_MIN_LENGTH = 2;
export const DISPLAY_NAME_MAX_LENGTH = 60;

export type DisplayNameProblem = 'too_short' | 'too_long' | 'invalid_characters';

/** Trims the name and turns every run of whitespace inside it into one space. */
export function normaliseDisplayName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

/** Checks the normalised name: 2 to 60 characters and no control characters. */
export function checkDisplayName(name: string): DisplayNameProblem[] {
  const normalised = normaliseDisplayName(name);
  const problems: DisplayNameProblem[] = [];
  const length = codePointLength(normalised);
  if (length < DISPLAY_NAME_MIN_LENGTH) problems.push('too_short');
  if (length > DISPLAY_NAME_MAX_LENGTH) problems.push('too_long');
  if (/\p{Cc}/u.test(normalised)) problems.push('invalid_characters');
  return problems;
}
