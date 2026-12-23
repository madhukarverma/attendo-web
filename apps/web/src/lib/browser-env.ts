// Public values for code that runs only in the browser and must stay small (the Supabase client and
// the lazily loaded Sentry client). Next.js inlines each NEXT_PUBLIC_* name at build time, and the
// build has already checked them with the Zod schema (next.config.ts), so they're read here without
// that schema, which would be built and run on every page load, and add about 15 KB to Sentry's
// chunk. Everywhere else reads `publicEnv` (public-env.ts).

/** Vercel and .env files hold `NAME=` for an unused variable: treat it as unset. */
const value = (raw: string | undefined) => (raw?.trim() ? raw.trim() : undefined);

/** The build only warns about a malformed optional DSN, so check its shape again here. */
function dsn(raw: string | undefined): string | undefined {
  const text = value(raw);
  if (text === undefined || !URL.canParse(text)) return undefined;
  const { protocol, username } = new URL(text);
  return ['https:', 'http:'].includes(protocol) && username !== '' ? text : undefined;
}

export const browserEnv = {
  // Required by the build; without one, createBrowserClient names what is missing.
  supabaseUrl: value(process.env.NEXT_PUBLIC_SUPABASE_URL) ?? '',
  supabaseAnonKey: value(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) ?? '',
  sentryDsn: dsn(process.env.NEXT_PUBLIC_SENTRY_DSN),
  commitSha: value(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA),
  vercelEnv: value(process.env.NEXT_PUBLIC_VERCEL_ENV),
};
