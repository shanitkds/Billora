/**
 * Route protection (Next 16 "proxy", formerly middleware).
 * A guest without any session cookie is sent to /login before any app page is rendered.
 * Cookies here are only a fast first filter; the real check is `/auth/me` in AuthGuard.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { IS_CROSS_ORIGIN_API } from './src/api/config';

const SESSION_COOKIES = ['billora_token', 'billora_refresh'];
const PUBLIC_PATHS = ['/login'];

export function proxy(request: NextRequest) {
  // Production: the API (and its session cookies) live on another host, so this site never
  // sees them. Skip the pre-check; AuthGuard's /auth/me call is the gate.
  if (IS_CROSS_ORIGIN_API) return NextResponse.next();

  const { pathname, search } = request.nextUrl;
  const hasSession = SESSION_COOKIES.some((name) => request.cookies.has(name));
  const isPublic = PUBLIC_PATHS.includes(pathname);

  if (!hasSession && !isPublic) {
    const url = new URL('/login', request.url);
    if (pathname !== '/') url.searchParams.set('next', pathname + search);
    return NextResponse.redirect(url);
  }

  // "/" has no page. /login is NOT bounced by cookie: a stale cookie would loop /login ↔ /dashboard.
  // A really signed-in user is sent on from /login by GuestGuard after /auth/me confirms the session.
  if (hasSession && pathname === '/') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  // Skip API calls, the Socket.IO endpoint (the gateway authenticates both), Next internals and static files.
  matcher: ['/((?!api|socket\\.io|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)'],
};
