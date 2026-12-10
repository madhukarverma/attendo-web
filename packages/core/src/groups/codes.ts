import { z } from 'zod';

/**
 * Join and teacher codes (GRP-F-001, GRP-F-002): 8 characters from A-Z and 2-9.
 *
 * Codes are generated in SQL (`create_class_group`) from this same alphabet. It leaves out I and O
 * as well as 0 and 1, like friend codes (6.1), so a code read aloud or copied from a whiteboard
 * can't be mistyped. 32 symbols also means one random byte masked to 5 bits picks a symbol
 * without bias. Stage 4 plan, decision D1.
 */
export const GROUP_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const GROUP_CODE_LENGTH = 8;

const GROUP_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;

/**
 * What a student types or pastes: any case, with spaces or hyphens ("abcd-efgh"). Returns the
 * canonical upper-case form, which may still be invalid.
 */
export function normaliseGroupCode(input: string): string {
  return input.replace(/[\s-]/g, '').toUpperCase();
}

export function isGroupCode(value: string): boolean {
  return GROUP_CODE_PATTERN.test(value);
}

/** Zod schema for a code field: normalises first, then checks the format (SEC-S-007). */
export const groupCodeSchema = z
  .string()
  .max(32)
  .transform(normaliseGroupCode)
  .refine(isGroupCode, { error: 'GRP-501' });
