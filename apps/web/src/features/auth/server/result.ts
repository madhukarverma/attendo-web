// What every auth action answers (AUTH-F-008, SEC-S-025): ok, or a section 17 code, the fields
// to mark, and nothing else. Never a thrown message, a stack trace or an echo of the input.

export type AuthErrorCode =
  | 'AUTH-101'
  | 'AUTH-102'
  | 'AUTH-103'
  | 'AUTH-104'
  | 'AUTH-105'
  | 'AUTH-108'
  | 'AUTH-109'
  | 'SYS-429'
  | 'SYS-500'
  | 'SYS-900';

export type AuthField =
  'email' | 'password' | 'displayName' | 'ageConfirmed' | 'termsAccepted' | 'turnstileToken';

export type AuthResult =
  | { ok: true; redirectTo?: string }
  | {
      ok: false;
      code: AuthErrorCode;
      fields?: AuthField[];
      /** AUTH-104 because the password is in a known breach (D1), not because of its length. */
      breached?: true;
      /** AUTH-109: the end of the suspension, as an ISO timestamp the screen formats. */
      until?: string;
    };

export type AuthFailure = Extract<AuthResult, { ok: false }>;

export function fail(
  code: AuthErrorCode,
  extra: Omit<AuthFailure, 'ok' | 'code'> = {},
): AuthFailure {
  return { ok: false, code, ...extra };
}

const FIELDS: readonly string[] = [
  'email',
  'password',
  'displayName',
  'ageConfirmed',
  'termsAccepted',
  'turnstileToken',
] satisfies AuthField[];

/** What a refused Zod parse carries that this needs: the path and message of each issue. */
interface ParseError {
  issues: readonly { path: readonly PropertyKey[]; message: string }[];
}

/**
 * A refused form: AUTH-104 when the password broke its rules, else SYS-900. The browser checks
 * the rest before the form runs this schema (the email and name fields check its pattern and
 * length as the student types), so only a tampered request gets SYS-900. Lists the fields,
 * never the values.
 */
export function invalidInput(error: ParseError): AuthResult {
  const fields = [
    ...new Set(
      error.issues
        .map((issue) => String(issue.path[0] ?? ''))
        .filter((name): name is AuthField => FIELDS.includes(name)),
    ),
  ];
  const passwordRule = error.issues.some(
    (issue) => issue.path[0] === 'password' && issue.message === 'AUTH-104',
  );
  return fail(passwordRule ? 'AUTH-104' : 'SYS-900', { fields });
}

/** Supabase Auth's codes for its own rate limits. */
export function isRateLimited(code: string | undefined): boolean {
  return isEmailRateLimited(code) || code === 'over_request_rate_limit';
}

/**
 * Supabase's limit on the mails it sends. It counts only mails actually sent, and Supabase sends
 * none for some addresses (an account that exists, or none), so a SYS-429 from it would tell
 * whether an account exists (AUTH-F-008). Callers that must not reveal that answer as if the
 * mail went, and log `email_rate_limited`; SYS-429 comes only from the Upstash windows, which
 * count every request alike.
 */
export function isEmailRateLimited(code: string | undefined): boolean {
  return code === 'over_email_send_rate_limit';
}
