import { NextResponse, type NextRequest } from 'next/server';
import { callbackTarget } from '../../../../features/auth';
import { NO_STORE } from '../../../../lib/errors';
import { createSupabaseServerClient } from '../../../../lib/supabase/server';

// Google sign-in and auth email links come back here (AUTH-F-009). The feature decides where to
// go; the session cookies it sets travel on the redirect.
export async function GET(request: NextRequest) {
  const supabase = await createSupabaseServerClient();
  const target = await callbackTarget(request.nextUrl.searchParams, supabase.auth);
  return NextResponse.redirect(new URL(target, request.url), { status: 303, headers: NO_STORE });
}
