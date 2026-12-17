import type { CookieOptions } from 'express';
import { env } from './env';

/**
 * Cookie OPTIONS only. Setting and clearing the cookies happens in
 * `utils/authCookies.ts`, so every auth cookie is handled in one place.
 */
const baseCookie: CookieOptions = {
  secure: env.COOKIE_SECURE, // HTTPS only in production
  sameSite: 'lax', // not sent on cross-site POSTs
  path: '/',
};

/** Access token cookie – httpOnly, so JavaScript (and XSS) can never read it. */
export const accessCookie: CookieOptions = { ...baseCookie, httpOnly: true };

/** Refresh token cookie – httpOnly as well; only `POST /auth/refresh` uses it. */
export const refreshCookie: CookieOptions = { ...baseCookie, httpOnly: true };

/** CSRF cookie – deliberately readable: the frontend copies it into a header. */
export const csrfCookie: CookieOptions = { ...baseCookie, httpOnly: false };
