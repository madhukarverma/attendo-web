// The auth forms' inputs (SEC-S-007): the same Zod schemas check them in the browser (TG8) and
// again in the server actions. Strict, so an unknown key is refused. The password and display
// name rules come from packages/core (AUTH-F-001, AUTH-F-002).
import {
  checkDisplayName,
  checkPassword,
  DISPLAY_NAME_MAX_LENGTH,
  normaliseDisplayName,
} from '@attendo/core';
import { z } from 'zod';

/** RFC 5321 caps an address at 254 characters. Stored and compared in lower case. */
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());

/** AUTH-104: at least 10 characters and at most 72 bytes (clarification g). */
export const passwordSchema = z
  .string()
  .max(1_000)
  .refine((value) => checkPassword(value).length === 0, { error: 'AUTH-104' });

/** Clarification h: normalised first, then 2 to 60 characters without control characters. */
const displayName = z
  .string()
  .max(DISPLAY_NAME_MAX_LENGTH * 4)
  .transform(normaliseDisplayName)
  .refine((value) => checkDisplayName(value).length === 0, { error: 'display_name' });

const turnstileToken = z.string().max(2_048);

export const signUpSchema = z.strictObject({
  email,
  password: passwordSchema,
  displayName,
  ageConfirmed: z.literal(true),
  termsAccepted: z.literal(true),
  turnstileToken,
});

export const signInSchema = z.strictObject({
  email,
  // Only "present" is checked here: a wrong password and a malformed one get the same AUTH-101.
  password: z.string().min(1).max(1_000),
  next: z.string().max(2_048).optional(),
});

export const forgotPasswordSchema = z.strictObject({ email, turnstileToken });

export const resetPasswordSchema = z.strictObject({ password: passwordSchema });

export const resendVerificationSchema = z.strictObject({ email });

export const consentSchema = z.strictObject({
  displayName,
  ageConfirmed: z.literal(true),
  termsAccepted: z.literal(true),
});

export type SignUpInput = z.input<typeof signUpSchema>;
export type SignInInput = z.input<typeof signInSchema>;
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;
export type ResendVerificationInput = z.input<typeof resendVerificationSchema>;
export type ConsentInput = z.input<typeof consentSchema>;
