// A server action that redirects rejects its call with Next.js's redirect error, and Next.js
// navigates; the auth and onboarding forms leave that error alone.

/** Next.js marks its redirect errors with a digest that starts with NEXT_REDIRECT. */
export function isRedirectError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null || !('digest' in error)) return false;
  return typeof error.digest === 'string' && error.digest.startsWith('NEXT_REDIRECT');
}
