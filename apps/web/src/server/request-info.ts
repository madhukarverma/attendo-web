import 'server-only';
import { isLocalHost } from '../lib/supabase/cookies';

// What a server action knows about the request it serves: the visitor's IP address (for the
// SEC-S-018 limits and Turnstile) and the site's own origin (for links in auth emails).

/** Vercel sets x-real-ip and x-forwarded-for itself; a visitor can't choose them. */
export function clientIp(headers: Headers): string | null {
  const real = headers.get('x-real-ip')?.trim();
  if (real) return real;
  const forwarded = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwarded ? forwarded : null;
}

/**
 * NEXT_PUBLIC_SITE_URL when set, else the request's own host. Supabase only sends links to the
 * addresses in its redirect allow-list, so a forged Host header can't point an email elsewhere.
 */
export function siteOrigin(headers: Headers, siteUrl: string | undefined): string {
  if (siteUrl) return new URL(siteUrl).origin;
  const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? 'localhost:3000';
  const protocol = isLocalHost(host) ? 'http' : 'https';
  return `${protocol}://${host}`;
}
