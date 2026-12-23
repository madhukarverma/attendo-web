import { z } from 'zod';

// SEC-S-002: the environment, checked with Zod. This file holds only the schemas, so
// next.config.ts can check them at build time; env.ts (server-only) and public-env.ts read them
// at run time. Error messages name the variable and the problem, never the value.
//
// Clarification h: every name in spec 20.1 is listed, and each becomes required in the stage
// whose code first reads it. Stage 0 code reads the two Supabase values (required) and
// CRON_SECRET; Stage 1's auth actions read the Upstash URL and token (rate limits, SEC-S-018) and
// the Turnstile secret (bot check), all required since then; TG8's sign-up and reset screens read
// the Turnstile site key, required since then. CRON_SECRET stays optional because its only
// reader, the cron guard, refuses every call while it's unset (fail closed). It becomes required in Stage 5, when the tick does real work.
// NEXT_PUBLIC_SENTRY_DSN (TG14) stays optional too: without it nothing is reported, which is what
// local development and CI want; Vercel's Preview and Production set it. The VERCEL_* names are
// Vercel's own system variables (the release and environment Sentry reports). Their NEXT_PUBLIC_
// copies are public beyond SEC-S-001's list of six: a commit SHA of a public repository and an
// environment name are not secrets (ADR-0027).

/**
 * Pasted values often carry spaces or a newline: trim them. Vercel and .env files also hold
 * `NAME=` for a variable that isn't used yet: treat it as unset.
 */
function blankToUndefined(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema.optional());
}

function required<T extends z.ZodType>(schema: T) {
  return z.preprocess(blankToUndefined, schema);
}

/** https anywhere; plain http only for a local Supabase or dev server. */
function isHttpsOrLocal(value: string): boolean {
  // Zod runs this even when the URL check above already failed, so a bad URL must not throw.
  if (!URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return (
    protocol === 'https:' || (protocol === 'http:' && ['localhost', '127.0.0.1'].includes(hostname))
  );
}

const webUrl = z.url().refine(isHttpsOrLocal, { error: 'must be https (http only for localhost)' });
const httpsUrl = z.url({ protocol: /^https$/ });
const text = z.string().trim().min(1);
/** Random secrets compared or hashed by the app: at least 32 characters (SEC-S-005). */
const strongSecret = z.string().min(32);
const commitSha = z.string().regex(/^[0-9a-f]{7,40}$/);
const vercelEnv = z.enum(['production', 'preview', 'development']);
/** The secrets Cloudflare publishes for tests: always pass, always fail, token already spent. */
const TURNSTILE_TEST_SECRET = /^[123]x0+AA$/;

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: optional(webUrl),
  NEXT_PUBLIC_SUPABASE_URL: required(webUrl),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: required(z.string().trim().min(20)),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: optional(text),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: required(text),
  // https; plain http only on localhost, where the end-to-end tests run a stand-in for Sentry.
  NEXT_PUBLIC_SENTRY_DSN: optional(webUrl),
  NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA: optional(commitSha),
  NEXT_PUBLIC_VERCEL_ENV: optional(vercelEnv),
});

const serverEnvFields = z.object({
  SUPABASE_SERVICE_ROLE_KEY: optional(z.string().trim().min(20)),
  CRON_SECRET: optional(strongSecret),
  VAPID_PRIVATE_KEY: optional(text),
  VAPID_SUBJECT: optional(z.string().startsWith('mailto:')),
  UPSTASH_REDIS_REST_URL: required(httpsUrl),
  UPSTASH_REDIS_REST_TOKEN: required(text),
  TURNSTILE_SECRET_KEY: required(text),
  SENTRY_AUTH_TOKEN: optional(text),
  ICAL_TOKEN_PEPPER: optional(strongSecret),
  SMTP_HOST: optional(text),
  SMTP_PORT: optional(z.coerce.number().int().min(1).max(65_535)),
  SMTP_USER: optional(text),
  SMTP_PASS: optional(text),
  SMTP_FROM: optional(text),
  OWNER_ALERT_EMAIL: optional(z.email()),
  // Set by Vercel on every build and function, not by the Owner: /api/health shows its first 7
  // characters (OPS-N-003).
  VERCEL_GIT_COMMIT_SHA: optional(commitSha),
  VERCEL_ENV: optional(vercelEnv),
  // Also Vercel's: the production host name, the site's address when NEXT_PUBLIC_SITE_URL is
  // unset (src/lib/site-url.ts, PUB-N-005).
  VERCEL_PROJECT_PRODUCTION_URL: optional(z.string().regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/iu)),
  // Set only by Playwright's server (playwright.config.ts): turns on /api/e2e/error. Never in
  // Vercel or .env files.
  ATTENDO_E2E: optional(z.literal('on')),
});

// The secret also keys the rate limits' hashes of IP addresses and emails (rate-limit.ts), so a
// published one on a deployed site would let anyone who reads those keys work them back.
const serverEnvSchema = serverEnvFields.refine(
  ({ VERCEL_ENV, TURNSTILE_SECRET_KEY }) =>
    (VERCEL_ENV !== 'production' && VERCEL_ENV !== 'preview') ||
    !TURNSTILE_TEST_SECRET.test(TURNSTILE_SECRET_KEY),
  { path: ['TURNSTILE_SECRET_KEY'], error: "is Cloudflare's published test secret (ADR-0033)" },
);

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

type Source = Record<string, string | undefined>;
type Warn = (message: string) => void;

/**
 * Required variables (the code reads them) stop the build or the server when missing or
 * malformed. A malformed optional variable (no code reads it yet, clarification h) can't break a
 * deploy: it is dropped, so nothing can use it, and named in a warning.
 */
function parseWith<T extends z.ZodObject>(
  schema: T,
  source: Source,
  label: string,
  warn: Warn,
): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;

  const problems = result.error.issues.map((issue) => {
    const name = String(issue.path[0] ?? '');
    const missing = issue.code === 'invalid_type' && blankToUndefined(source[name]) === undefined;
    return { name, text: missing ? `${name} is missing` : `${name} ${issue.message}` };
  });
  const isRequired = (name: string) => {
    const field = schema.shape[name] as z.ZodType | undefined;
    return field !== undefined && !field.safeParse(undefined).success;
  };
  const blocking = problems.filter(({ name }) => isRequired(name));
  if (blocking.length > 0) {
    const list = blocking.map(({ text }) => text).join('; ');
    throw new Error(`Invalid ${label} environment variables: ${list}`);
  }

  const dropped = new Set(problems.map(({ name }) => name));
  warn(
    `Ignoring malformed ${label} environment variables that no code reads yet: ${problems
      .map(({ text }) => text)
      .join('; ')}`,
  );
  return schema.parse(
    Object.fromEntries(Object.entries(source).filter(([name]) => !dropped.has(name))),
  );
}

/** `warn` receives the names of dropped variables; public-env.ts passes nothing. */
export function parsePublicEnv(source: Source, warn: Warn = () => undefined): PublicEnv {
  return parseWith(publicEnvSchema, source, 'public', warn);
}

export function parseServerEnv(source: Source, warn: Warn = () => undefined): ServerEnv {
  return parseWith(serverEnvSchema, source, 'server', warn);
}
