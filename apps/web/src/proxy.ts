import { NextResponse, type NextRequest } from 'next/server';
import { publicEnv } from './lib/public-env';
import {
  accessFor,
  decide,
  isDynamicAccess,
  type Decision,
  type Viewer,
} from './lib/routing/access';
import { buildCsp, createNonce } from './lib/security/csp';
import { createProxySupabase } from './lib/supabase/proxy';

// The proxy (spec 4.3): refreshes the Supabase session, sets the content security policy (a
// nonce on dynamic pages, SEC-S-028), sends visitors to sign-in, /welcome or /onboarding, and
// hides /console from anyone without a platform role and a second factor (SEC-S-005). It's a
// convenience: every server action and RPC re-checks permissions (SEC-S-004).

const dev = process.env.NODE_ENV === 'development';
const supabaseUrl = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
const sentryDsn = publicEnv.NEXT_PUBLIC_SENTRY_DSN;

/**
 * Reads the signed-in visitor, or null. A session that can't be read counts as signed out (fail
 * closed). If the profile can't be read, the visitor passes through to the page, which checks
 * again (SEC-S-004), rather than being sent to /welcome by mistake.
 */
async function readViewer(
  supabase: ReturnType<typeof createProxySupabase>['supabase'],
  needsStaff: boolean,
): Promise<Viewer | null | 'unknown'> {
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (error || !userId) return null;

  const [profile, roles] = await Promise.all([
    supabase
      .from('profiles')
      .select('age_confirmed_at, onboarded_at')
      .eq('id', userId)
      .maybeSingle(),
    needsStaff
      ? supabase.from('platform_roles').select('role').eq('user_id', userId).limit(1)
      : Promise.resolve(null),
  ]);
  if (profile.error) return 'unknown';
  return {
    consented: Boolean(profile.data?.age_confirmed_at),
    onboarded: Boolean(profile.data?.onboarded_at),
    staff: Boolean(roles?.data?.length),
    mfa: data.claims.aal === 'aal2',
  };
}

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const access = accessFor(pathname);

  if (!isDynamicAccess(access)) {
    const response = NextResponse.next();
    response.headers.set('Content-Security-Policy', buildCsp({ supabaseUrl, sentryDsn, dev }));
    return response;
  }

  const { supabase, commit } = createProxySupabase(request);
  let decision: Decision;
  if (access === 'signedOut') {
    // Sign-in screens only need the session refreshed: decide() lets everyone through.
    await supabase.auth.getClaims();
    decision = { kind: 'next' };
  } else {
    const viewer = await readViewer(supabase, access === 'console');
    if (viewer === 'unknown') {
      // The profile couldn't be read: the console fails closed, other pages check again.
      decision = access === 'console' ? { kind: 'notFound' } : { kind: 'next' };
    } else {
      decision = decide(access, `${pathname}${search}`, viewer);
    }
  }

  if (decision.kind === 'redirect') {
    return commit(NextResponse.redirect(new URL(decision.to, request.url)));
  }
  if (decision.kind === 'notFound') {
    // Renders the static 404 page, so it gets the static policy.
    const response = NextResponse.rewrite(new URL('/_hidden', request.url), { status: 404 });
    response.headers.set('Content-Security-Policy', buildCsp({ supabaseUrl, sentryDsn, dev }));
    return commit(response);
  }

  // Next.js reads the nonce from the request's policy and puts it on its own scripts. Pages can
  // read it from x-nonce for scripts of their own.
  const nonce = createNonce();
  const csp = buildCsp({ nonce, supabaseUrl, sentryDsn, dev });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return commit(response);
}

export const config = {
  // Everything except Next.js internals (build assets, images, dev reload) and plain files. A
  // path under /app or /console always runs the proxy, even when it ends like a file
  // (`/app/classes/x.png` is a subject page).
  matcher: [
    '/((?!_next/|favicon\\.ico|(?!app/|console/).*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|txt|xml|webmanifest|woff2)$).*)',
  ],
};
