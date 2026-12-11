# ADR-0011: Calendar sync is a one-way, per-user secret iCalendar feed

- Status: Accepted
- Date: 2026-12-10

## Context

Many students live in Google Calendar or their phone's calendar and want their classes, exams
and holidays there too (CAL-F-010). Attendo is the source of truth for the timetable, group
changes and the academic calendar; nothing needs to flow back. The feature must be free, work
with every calendar app, and never expose one student's schedule to another.

## Decision

- Each user can create one secret feed URL, `https://<SITE_URL>/api/ical/<token>.ics`, served by
  a route handler that returns an RFC 5545 iCalendar file (CAL-F-010).
- The token is 32 random bytes (base64url). Only its HMAC-SHA256 with `ICAL_TOKEN_PEPPER` is
  stored (`ical_tokens`, 6.5), and the link is shown once. "Reset link" revokes it; "Turn off"
  deletes it.
- The route never uses the service role. It hashes the token and calls the `SECURITY DEFINER`
  RPC `ical_feed(p_token_hash)`, granted to `anon`, which returns only that user's rows.
- The feed covers term start to term end plus 30 days: classes with group changes applied, events
  as all-day entries, and reminders if the user opts in. UIDs are stable, times are UTC with
  `TZID` metadata.
- Responses use `Cache-Control: private, max-age=900` and a limit of 60 requests an hour per token
  (Upstash). An invalid token gets a bare 404.
- Tests parse the feed with `ical.js` (a dev dependency for tests only).

## Consequences

- Works with Google Calendar, Apple Calendar, Outlook and anything that subscribes to `webcal://`
  links, with no OAuth and no calendar API quotas.
- One-way only: edits made in the calendar app don't come back to Attendo.
- Calendar apps refresh on their own schedule (Google often every 8 to 24 hours), so the UI says
  so. A cancellation may show late in the calendar; push notifications cover urgent changes
  (ADR-0010).
- The URL is a bearer secret: anyone who has it can read the feed. Hashing with a pepper means a
  database leak doesn't reveal working links, and resetting is one tap.

## Alternatives considered

- Two-way sync through the Google Calendar API: OAuth scopes needing Google's app verification,
  per-user quotas, and Google only.
- A CalDAV server: far more to build and secure, for features nobody asked for.
- A one-off `.ics` download: goes stale as soon as the timetable changes.
