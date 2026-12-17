import { createTranslator } from 'next-intl';
import messages from '../../messages/en.json';

// SEC-S-025: an error response carries a code (spec 17) and its generic message, nothing else:
// no stack trace, no thrown message, no input echoed back. Unknown errors are SYS-900 (0.6).

/** Every code in use: each has its message at errors.<CODE> in en.json (spec 17). */
export type ErrorCode = keyof (typeof messages)['errors'];

/** The codes in use, in en.json's order: the help page lists them, one page each. */
export const ERROR_CODES = Object.keys(messages.errors) as ErrorCode[];

export function isErrorCode(value: string): value is ErrorCode {
  return Object.hasOwn(messages.errors, value);
}

/** The SYS codes an API response can carry; the AUTH codes belong to the auth screens. */
export type SystemErrorCode = Extract<ErrorCode, `SYS-${string}`>;

export interface ErrorBody {
  error: { code: SystemErrorCode; message: string };
}

const t = createTranslator({ locale: 'en-IN', messages, namespace: 'errors' });

/** No response from the API is cached: each one depends on who asks, and when. */
export const NO_STORE = { 'Cache-Control': 'no-store' } as const;

export function errorBody(code: SystemErrorCode): ErrorBody {
  return { error: { code, message: t(code) } };
}

export function errorResponse(code: SystemErrorCode, status: number): Response {
  return Response.json(errorBody(code), { status, headers: NO_STORE });
}
