// What the auth forms show, resolved from messages/en.json on the server (copy-server.tsx) and
// passed down as props: the forms run in the browser without next-intl's client runtime, which
// keeps the sign-in pages inside the 150 KB public budget (PERF-N-003).
import type { ReactNode } from 'react';
import { fill } from '../../../lib/copy';
import type { AuthErrorCode, AuthFailure } from '../server/result';

/** Every code an auth screen can show: the actions' codes and the Google callback's. */
export type ShownCode = AuthErrorCode | 'AUTH-106' | 'AUTH-107';

/** What a form shows: its action's failure, or a code that came another way. */
export type ShownFailure = { code: ShownCode } & Omit<AuthFailure, 'ok' | 'code'>;

/** `errors.<CODE>` for each code. AUTH-109 keeps its `{date}` placeholder. */
export type ErrorCopy = Record<ShownCode, string>;

export interface FieldsCopy {
  email: string;
  password: string;
  newPassword: string;
  passwordHelper: string;
  passwordBreached: string;
  displayName: string;
  displayNameHelper: string;
  /** The browser's message for an address the schema would refuse, such as "name@gmail". */
  emailInvalid: string;
  /** The browser's message for a name under 2 characters once its spaces are tidied. */
  displayNameInvalid: string;
  /** "Password strength: weak" and the rest, by passwordStrength's score, 0 to 4. */
  strength: readonly [string, string, string, string, string];
  securityCheck: string;
  google: string;
  or: string;
  /** The ErrorNote's link (spec 9.6). Until Stage 8's feedback form, it opens the help page. */
  reportProblem: string;
  errors: ErrorCopy;
}

/** The 18+ confirmation, the terms and the notice (AUTH-F-002, PRV-P-002). */
export interface ConsentCopy {
  ageConfirmed: string;
  terms: ReactNode;
  notice: ReactNode;
}

/** An inline link inside a sentence: underlined, so it isn't told apart by colour alone. */
export const TEXT_LINK = 'font-semibold text-ink underline underline-offset-4';

/** A link on its own, not inside a sentence: the 9.9 touch target. */
export const TOUCH_LINK = `inline-flex min-h-[44px] items-center ${TEXT_LINK}`;

/** The failure's message, with AUTH-109's date filled in. */
export function failureMessage(errors: ErrorCopy, failure: ShownFailure) {
  return fill(errors[failure.code], { date: failure.until ?? '' });
}
