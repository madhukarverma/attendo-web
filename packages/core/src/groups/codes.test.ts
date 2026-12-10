import { describe, expect, it } from 'vitest';
import {
  GROUP_CODE_ALPHABET,
  GROUP_CODE_LENGTH,
  groupCodeSchema,
  isGroupCode,
  normaliseGroupCode,
} from './codes';

describe('group codes', () => {
  it('GRP-F-001 codes are 8 characters from A-Z and 2-9, without look-alikes', () => {
    expect(GROUP_CODE_LENGTH).toBe(8);
    expect(GROUP_CODE_ALPHABET).toHaveLength(32);
    expect(new Set(GROUP_CODE_ALPHABET).size).toBe(32);
    expect(GROUP_CODE_ALPHABET).toMatch(/^[A-Z2-9]+$/);
    for (const lookAlike of ['0', '1', 'O', 'I']) {
      expect(GROUP_CODE_ALPHABET).not.toContain(lookAlike);
    }
  });

  it('GRP-F-002 accepts every code built from the alphabet', () => {
    expect(isGroupCode('ABCD2345')).toBe(true);
    expect(isGroupCode('ZZZZ9999')).toBe(true);
    expect(isGroupCode(GROUP_CODE_ALPHABET.slice(0, 8))).toBe(true);
    expect(isGroupCode(GROUP_CODE_ALPHABET.slice(24, 32))).toBe(true);
  });

  it('GRP-F-002 rejects wrong lengths, look-alikes and other characters', () => {
    for (const code of [
      'ABCD234',
      'ABCD23456',
      'ABCD2340',
      'ABCD2341',
      'ABCDO234',
      'ABCDI234',
      'abcd2345',
      'ABCD 234',
      '',
    ]) {
      expect(isGroupCode(code)).toBe(false);
    }
  });

  it('GRP-F-002 normalises what a student types or pastes', () => {
    expect(normaliseGroupCode(' abcd-2345 ')).toBe('ABCD2345');
    expect(normaliseGroupCode('ab cd 23 45')).toBe('ABCD2345');
    expect(normaliseGroupCode('ABCD2345')).toBe('ABCD2345');
  });

  it('GRP-F-002 the code schema normalises, then validates (SEC-S-007)', () => {
    expect(groupCodeSchema.parse('abcd-2345')).toBe('ABCD2345');
    const wrong = groupCodeSchema.safeParse('abcd-2340');
    expect(wrong.success).toBe(false);
    expect(wrong.error?.issues[0]?.message).toBe('GRP-501');
    expect(groupCodeSchema.safeParse('A'.repeat(33)).success).toBe(false);
    expect(groupCodeSchema.safeParse(12345678).success).toBe(false);
  });
});
