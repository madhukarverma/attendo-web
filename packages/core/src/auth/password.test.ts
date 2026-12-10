import { describe, expect, test } from 'vitest';
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN_LENGTH,
  checkPassword,
  passwordStrength,
} from './password.ts';

describe('checkPassword', () => {
  test('AUTH-F-001 needs at least 10 characters', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(10);
    expect(checkPassword('a'.repeat(9))).toEqual(['too_short']);
    expect(checkPassword('a'.repeat(10))).toEqual([]);
    expect(checkPassword('')).toEqual(['too_short']);
  });

  test('AUTH-F-001 counts characters, not UTF-16 units', () => {
    expect(checkPassword('😀'.repeat(9))).toEqual(['too_short']);
    expect(checkPassword('😀'.repeat(10))).toEqual([]);
  });

  test('AUTH-F-001 refuses more than 72 bytes, the bcrypt limit', () => {
    expect(PASSWORD_MAX_BYTES).toBe(72);
    expect(checkPassword('a'.repeat(72))).toEqual([]);
    expect(checkPassword('a'.repeat(73))).toEqual(['too_long']);
    expect(checkPassword('é'.repeat(36))).toEqual([]);
    expect(checkPassword('é'.repeat(37))).toEqual(['too_long']);
    expect(checkPassword('अ'.repeat(24))).toEqual([]);
    expect(checkPassword('अ'.repeat(25))).toEqual(['too_long']);
    expect(checkPassword('😀'.repeat(18))).toEqual([]);
    expect(checkPassword('😀'.repeat(19))).toEqual(['too_long']);
  });
});

describe('passwordStrength', () => {
  test('AUTH-F-001 scores 0 when the rules fail', () => {
    expect(passwordStrength('short')).toBe(0);
    expect(passwordStrength('a'.repeat(80))).toBe(0);
  });

  test('AUTH-F-001 longer passwords score higher', () => {
    expect(passwordStrength('mangotrees')).toBe(1);
    expect(passwordStrength('mangotreesxy')).toBe(2);
    expect(passwordStrength('mangotreesgrowup')).toBe(3);
  });

  test('AUTH-F-001 three kinds of character add one', () => {
    expect(passwordStrength('Mangotree7')).toBe(2);
    expect(passwordStrength('Mango trees 7 grow')).toBe(4);
    expect(passwordStrength('mango-tree7')).toBe(2);
  });

  test('AUTH-F-001 runs and common words take one away, never below 1', () => {
    expect(passwordStrength('mangoaaaatrees')).toBe(1);
    expect(passwordStrength('mangoabcdtrees')).toBe(1);
    expect(passwordStrength('mango9876trees')).toBe(1);
    expect(passwordStrength('MANGOWXYZtrees')).toBe(1);
    expect(passwordStrength('Password2026!xyz')).toBe(3);
    expect(passwordStrength('myQwertyKeys')).toBe(1);
    expect(passwordStrength('attendo-rocks')).toBe(1);
    expect(passwordStrength('aaaaaaaaaa')).toBe(1);
  });

  test('AUTH-F-001 short or mixed runs do not count', () => {
    expect(passwordStrength('mangoabctrees')).toBe(2);
    expect(passwordStrength('mango9z8ytrees')).toBe(2);
    expect(passwordStrength('mango78:;trees')).toBe(3);
    expect(passwordStrength('mangoaaatrees')).toBe(2);
    expect(passwordStrength('abcxyzmango')).toBe(1);
  });
});
