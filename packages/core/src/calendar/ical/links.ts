// The feed address and its "add to calendar" links (CAL-F-010 item 1).

/** A token is 32 random bytes in base64url without padding: 43 characters. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

/**
 * Reads the token from the route segment `<token>.ics` (spec 4.3). Null for anything else, so the
 * handler can answer 404 with no detail.
 */
export function tokenFromFeedFile(file: string): string | null {
  if (!file.endsWith('.ics')) return null;
  const token = file.slice(0, -'.ics'.length);
  return TOKEN.test(token) ? token : null;
}

export interface FeedLinks {
  /** "Copy link": https://<SITE_URL>/api/ical/<token>.ics */
  https: string;
  /** "Add to Apple Calendar or Outlook" */
  webcal: string;
  /** "Add to Google Calendar" */
  google: string;
}

/** An origin such as 'https://attendo.vercel.app', optionally with a trailing slash. */
const SITE_URL = /^(https?):\/\/([^/?#\s]+)\/?$/;

/** Builds the three links from the site's address (`NEXT_PUBLIC_SITE_URL`) and the token. */
export function feedLinks(siteUrl: string, token: string): FeedLinks {
  const match = SITE_URL.exec(siteUrl);
  if (!match) throw new RangeError('The site address must be an http or https origin');
  const [, scheme, host] = match as unknown as [string, string, string];
  const path = `${host}/api/ical/${token}.ics`;
  const https = `${scheme}://${path}`;
  const webcal = `webcal://${path}`;
  return {
    https,
    webcal,
    google: `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}`,
  };
}
