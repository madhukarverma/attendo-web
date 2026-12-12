import { describe, expect, it } from 'vitest';
import { regexes } from 'zod/mini';
import { EMAIL_PATTERN } from './email-pattern';
import {
  consentSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from './schemas';

// The schemas run in the browser before each action, and again in it (SEC-S-007, spec 4.6).

const signUp = {
  email: '  Asha@Example.COM ',
  password: 'correct horse battery',
  displayName: '  Asha   Rao ',
  ageConfirmed: true,
  termsAccepted: true,
  turnstileToken: 'token',
};

describe('SEC-S-007 auth schemas', () => {
  it('SEC-S-007 sign-up trims and lower-cases the email and normalises the name', () => {
    const parsed = signUpSchema.parse(signUp);
    expect(parsed.email).toBe('asha@example.com');
    expect(parsed.displayName).toBe('Asha Rao');
  });

  it('SEC-S-007 an unknown key is refused', () => {
    expect(signUpSchema.safeParse({ ...signUp, role: 'admin' }).success).toBe(false);
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x', admin: true }).success).toBe(
      false,
    );
  });

  it('AUTH-F-001 a short or over-long password fails with AUTH-104', () => {
    for (const password of ['short', 'ü'.repeat(37)]) {
      const result = resetPasswordSchema.safeParse({ password });
      expect(result.error?.issues[0]?.message).toBe('AUTH-104');
    }
  });

  it('AUTH-F-002 the 18+ confirmation and the terms must both be true', () => {
    expect(signUpSchema.safeParse({ ...signUp, ageConfirmed: false }).success).toBe(false);
    expect(
      consentSchema.safeParse({ displayName: 'Asha', ageConfirmed: true, termsAccepted: false })
        .success,
    ).toBe(false);
  });

  it('AUTH-F-002 a name of one character after normalising is refused', () => {
    const result = consentSchema.safeParse({
      displayName: '  a   ',
      ageConfirmed: true,
      termsAccepted: true,
    });
    expect(result.error?.issues[0]?.path).toEqual(['displayName']);
  });

  it('SEC-S-007 sign-in needs a well-formed email and some password; next is optional', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(signInSchema.safeParse({ email: 'not an email', password: 'x' }).success).toBe(false);
    expect(signInSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(forgotPasswordSchema.safeParse({ email: 'a@b.co', turnstileToken: '' }).success).toBe(
      true,
    );
  });

  it('SEC-S-007 the email fields check the same pattern as Zod, so a typo stops in the browser', () => {
    const samples = [
      'asha@example.com',
      "o'neil+mca@nitt.edu",
      'a.b-c_d@mail.co.in',
      'asha@gmail',
      'asha@@gmail.com',
      '.asha@gmail.com',
      'asha..rao@gmail.com',
      'asha.@gmail.com',
      'asha@-gmail.com',
      'asha@gmail.c',
      'asha rao@gmail.com',
    ];
    for (const sample of samples)
      expect(EMAIL_PATTERN.test(sample), sample).toBe(regexes.email.test(sample));
    expect(signUpSchema.safeParse({ ...signUp, email: 'asha@gmail' }).success).toBe(false);
  });
});
