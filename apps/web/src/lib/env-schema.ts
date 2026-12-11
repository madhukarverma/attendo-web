import { z } from 'zod';

// SEC-S-002: the environment, checked with Zod. This file holds only the schemas, so
// next.config.ts can check them at build time; env.ts (server-only) and public-env.ts read them
// at run time. Error messages name the variable and the problem, never the value.
//
// Clarification h: every name in spec 20.1 is listed, and each becomes required in the stage
// whose code first reads it. Stage 0 code reads only the two Supabase values.

/** Vercel and .env files often hold `NAME=` for a variable that isn't used yet: treat it as unset. */
function blankToUndefined(value: unknown): unknown {
  return typeof value === 'string' && value.trim() === '' ? undefined : value;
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

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: optional(webUrl),
  NEXT_PUBLIC_SUPABASE_URL: required(webUrl),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: required(z.string().trim().min(20)),
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: optional(text),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional(text),
  NEXT_PUBLIC_SENTRY_DSN: optional(httpsUrl),
});

const serverEnvSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: optional(z.string().trim().min(20)),
  CRON_SECRET: optional(strongSecret),
  VAPID_PRIVATE_KEY: optional(text),
  VAPID_SUBJECT: optional(z.string().startsWith('mailto:')),
  UPSTASH_REDIS_REST_URL: optional(httpsUrl),
  UPSTASH_REDIS_REST_TOKEN: optional(text),
  TURNSTILE_SECRET_KEY: optional(text),
  SENTRY_AUTH_TOKEN: optional(text),
  ICAL_TOKEN_PEPPER: optional(strongSecret),
  SMTP_HOST: optional(text),
  SMTP_PORT: optional(z.coerce.number().int().min(1).max(65_535)),
  SMTP_USER: optional(text),
  SMTP_PASS: optional(text),
  SMTP_FROM: optional(text),
  OWNER_ALERT_EMAIL: optional(z.email()),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

type Source = Record<string, string | undefined>;

function parseWith<T extends z.ZodType>(schema: T, source: Source, label: string): z.infer<T> {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  const problems = result.error.issues.map((issue) => {
    const name = issue.path.join('.');
    return issue.code === 'invalid_type' && issue.input === undefined
      ? `${name} is missing`
      : `${name} ${issue.message}`;
  });
  throw new Error(`Invalid ${label} environment variables: ${problems.join('; ')}`);
}

export function parsePublicEnv(source: Source): PublicEnv {
  return parseWith(publicEnvSchema, source, 'public');
}

export function parseServerEnv(source: Source): ServerEnv {
  return parseWith(serverEnvSchema, source, 'server');
}
