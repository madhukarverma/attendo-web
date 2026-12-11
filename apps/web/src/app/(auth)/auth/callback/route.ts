import { NextResponse, type NextRequest } from 'next/server';

// OAuth and email-link callback (AUTH, Stage 1). Until then it sends the visitor to sign in.
export function GET(request: NextRequest) {
  return NextResponse.redirect(new URL('/sign-in', request.url), 303);
}
