// Friend codes (spec 6.1): 6 characters from A-Z and 2-9, without 0, O, 1 or I. The database
// trigger generates them (Stage 0 TG9); these helpers read what a person types.

export const FRIEND_CODE_LENGTH = 6;

/** A-Z without I and O, then 2-9: 32 characters, none easy to mistake for another. */
export const FRIEND_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const FRIEND_CODE_PATTERN = new RegExp(
  `^[${FRIEND_CODE_ALPHABET}]{${String(FRIEND_CODE_LENGTH)}}$`,
);

/**
 * Turns typed or pasted input into the stored form: upper case, without spaces or hyphens, so
 * "ab3 k7q" and "AB3-K7Q" both become "AB3K7Q". It doesn't check the result: use isFriendCode.
 */
export function normaliseFriendCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

/** True when the value is already a well-formed friend code (normalise it first). */
export function isFriendCode(value: string): boolean {
  return FRIEND_CODE_PATTERN.test(value);
}
