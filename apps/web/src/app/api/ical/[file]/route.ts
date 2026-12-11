import { NO_STORE } from '../../../../lib/errors';

// The calendar feed, `/api/ical/<token>.ics` (spec 4.3, CAL-F, Stage 3). Until Stage 3 no link
// exists, so every request is a 404 with no body.
export function GET(): Response {
  return new Response(null, { status: 404, headers: NO_STORE });
}
