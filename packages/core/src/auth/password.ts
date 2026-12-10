// AUTH-F-001: password rules and the strength meter on sign-up and reset.
import { codePointLength } from '../text.ts';

export const PASSWORD_MIN_LENGTH = 10;
/** bcrypt reads at most 72 bytes, and Supabase Auth refuses longer passwords. */
export const PASSWORD_MAX_BYTES = 72;

export type PasswordProblem = 'too_short' | 'too_long';

/** 0 fails the rules; 1 weak, 2 fair, 3 good, 4 strong. */
export type PasswordStrength = 0 | 1 | 2 | 3 | 4;

const RUN_LENGTH = 4;
const COMMON_WORDS = /password|qwerty|attendo/i;

function utf8Length(text: string): number {
  let bytes = 0;
  for (const char of text) {
    // A character outside the Basic Multilingual Plane is a surrogate pair: 4 bytes in UTF-8.
    const unit = char.charCodeAt(0);
    if (char.length === 2) bytes += 4;
    else if (unit < 0x80) bytes += 1;
    else if (unit < 0x800) bytes += 2;
    else bytes += 3;
  }
  return bytes;
}

/** The rules that block a password (AUTH-104). Empty when it passes. */
export function checkPassword(password: string): PasswordProblem[] {
  const problems: PasswordProblem[] = [];
  if (codePointLength(password) < PASSWORD_MIN_LENGTH) problems.push('too_short');
  if (utf8Length(password) > PASSWORD_MAX_BYTES) problems.push('too_long');
  return problems;
}

function characterClasses(password: string): number {
  return [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((pattern) => pattern.test(password))
    .length;
}

type Kind = 'letter' | 'digit' | 'other';

function kindOf(char: string): Kind {
  if (/^[a-z]$/.test(char)) return 'letter';
  if (/^\d$/.test(char)) return 'digit';
  return 'other';
}

/** A run of 4 identical characters, or 4 letters or digits counting up or down (abcd, 4321). */
function hasRun(password: string): boolean {
  let previous: string | null = null;
  let same = 1;
  let up = 1;
  let down = 1;
  for (const char of password.toLowerCase()) {
    if (previous !== null) {
      const kind = kindOf(char);
      const sequential = kind !== 'other' && kind === kindOf(previous);
      const step = char.charCodeAt(0) - previous.charCodeAt(0);
      same = char === previous ? same + 1 : 1;
      up = sequential && step === 1 ? up + 1 : 1;
      down = sequential && step === -1 ? down + 1 : 1;
      if (Math.max(same, up, down) >= RUN_LENGTH) return true;
    }
    previous = char;
  }
  return false;
}

/**
 * The meter's score. Advisory only: `checkPassword` is what blocks. Longer passwords score
 * higher, three or more kinds of character add one, and runs or common words take one away.
 */
export function passwordStrength(password: string): PasswordStrength {
  if (checkPassword(password).length > 0) return 0;
  const length = codePointLength(password);
  let score = length >= 16 ? 3 : length >= 12 ? 2 : 1;
  if (characterClasses(password) >= 3) score += 1;
  if (hasRun(password) || COMMON_WORDS.test(password)) score -= 1;
  return Math.min(4, Math.max(1, score)) as PasswordStrength;
}
