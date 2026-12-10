import { describe, expect, test } from 'vitest';
import {
  FRIEND_CODE_ALPHABET,
  FRIEND_CODE_LENGTH,
  isFriendCode,
  normaliseFriendCode,
} from './friend-code';

describe('6.1 friend codes', () => {
  test('6.1 the alphabet is A-Z and 2-9 without 0, O, 1 or I', () => {
    expect(FRIEND_CODE_ALPHABET).toHaveLength(32);
    expect(new Set(FRIEND_CODE_ALPHABET).size).toBe(32);
    for (const excluded of ['0', 'O', '1', 'I']) {
      expect(FRIEND_CODE_ALPHABET).not.toContain(excluded);
    }
    expect(FRIEND_CODE_LENGTH).toBe(6);
  });

  test.each([
    ['ab3k7q', 'AB3K7Q'],
    ['  AB3 K7Q ', 'AB3K7Q'],
    ['ab3-k7q', 'AB3K7Q'],
    ['AB3\tK7Q', 'AB3K7Q'],
  ])('FRN-F-001 normalises %j to %j', (input, expected) => {
    expect(normaliseFriendCode(input)).toBe(expected);
  });

  test.each(['AB3K7Q', 'ZZZZZZ', '234567', 'HJKMNP'])('FRN-F-001 %s is a friend code', (code) => {
    expect(isFriendCode(code)).toBe(true);
  });

  test.each([
    ['too short', 'AB3K7'],
    ['too long', 'AB3K7QX'],
    ['lower case', 'ab3k7q'],
    ['contains O', 'AB3K7O'],
    ['contains 0', 'AB3K70'],
    ['contains I', 'AB3KIQ'],
    ['contains 1', 'AB3K1Q'],
    ['contains a space', 'AB3 K7'],
    ['empty', ''],
  ])('FRN-F-001 rejects a code that is %s', (_reason, code) => {
    expect(isFriendCode(code)).toBe(false);
  });
});
