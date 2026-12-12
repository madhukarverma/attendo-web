// What the auth forms show, resolved from messages/en.json on the server (copy-server.tsx) and
// passed down as props: the forms run in the browser without next-intl's client runtime, which
// keeps the sign-in pages inside the 150 KB public budget (PERF-N-003).
import type { ReactNode } from 'react';
import type { AuthErrorCode } from '../server/result';

/** Every code an auth screen can show: the actions' codes and the Google callback's. */
export type ShownCode = AuthErrorCode | 'AUTH-106' | 'AUTH-107';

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

/** 0.6: dates with a year read `d MMM yyyy`, in the institution's time zone. */
const DATE = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Asia/Kolkata',
});

/** The failure's message, with AUTH-109's date filled in. */
export function failureMessage(errors: ErrorCopy, failure: { code: ShownCode; until?: string }) {
  const message = errors[failure.code];
  if (failure.code !== 'AUTH-109') return message;
  const date = failure.until === undefined ? '' : DATE.format(new Date(failure.until));
  return message.replace('{date}', date);
}

/** The help page for a code (spec 17). */
export function helpHref(code: ShownCode): string {
  return `/help/errors/${code}`;
}
