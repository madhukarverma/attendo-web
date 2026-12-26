import { NextResponse, type NextRequest } from 'next/server';
import { callbackTarget } from '../../../../features/auth';
import { NO_STORE } from '../../../../lib/errors';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

// Google sign-in and auth email links come back here (AUTH-F-009). The feature decides where to
// go; the session cookies it sets travel on the redirect.
export async function GET(request: NextRequest) {
  const { nextUrl, cookies } = request;
  const supabase = await createSupabaseServerClient();
  const target = await callbackTarget(nextUrl.searchParams, supabase.auth, cookies);
  return NextResponse.redirect(new URL(target, request.url), { status: 303, headers: NO_STORE });
}

/**
 * Some mail scanners ask about a link with HEAD before the student opens it. Next.js would run
 * GET for that, and the link, which works once (SEC-S-014), would be used up.
 */
export function HEAD() {
  return new NextResponse(null, { headers: NO_STORE });
}
