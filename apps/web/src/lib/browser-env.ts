// Public values for code that runs only in the browser and must stay small (the lazily loaded
// Sentry client). Next.js inlines each NEXT_PUBLIC_* name at build time, and the build has already
// checked them with the Zod schema (next.config.ts), so they're read here without Zod, which would
// add about 15 KB to the chunk. Everywhere else reads `publicEnv` (public-env.ts).

/** Vercel and .env files hold `NAME=` for an unused variable: treat it as unset. */
const value = (raw: string | undefined) => (raw?.trim() ? raw.trim() : undefined);

export const browserEnv = {
  sentryDsn: value(process.env.NEXT_PUBLIC_SENTRY_DSN),
  commitSha: value(process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA),
  vercelEnv: value(process.env.NEXT_PUBLIC_VERCEL_ENV),
};
