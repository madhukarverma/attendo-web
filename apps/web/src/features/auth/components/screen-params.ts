import 'server-only';
import { publicEnv } from '../../../lib/public-env';
import type { ShownCode } from './copy';

// What the auth screens read from the request and the environment.

export type Param = string | string[] | undefined;

/** One value of a query parameter: the first when it's repeated. */
export function single(value: Param): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/** The codes /auth/callback sends back to sign-in; anything else in `error` is ignored. */
const CALLBACK_CODES: readonly ShownCode[] = ['AUTH-103', 'AUTH-106', 'AUTH-107'];

export function callbackError(value: Param): ShownCode | undefined {
  const code = single(value);
  return CALLBACK_CODES.find((known) => known === code);
}

/** The Turnstile site key, required since TG8 (clarification h): the build fails without it. */
export function turnstileSiteKey(): string {
  return publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
}

/** The name Google gave the account, cut to the 60 characters a display name allows. */
export function googleName(metadata: Record<string, unknown> | undefined): string {
  const name = metadata?.full_name ?? metadata?.name;
  return typeof name === 'string' ? Array.from(name.trim()).slice(0, 60).join('') : '';
}
